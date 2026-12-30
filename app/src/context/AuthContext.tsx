import React, { createContext, useContext, useState, useEffect } from 'react';
import { router } from 'expo-router';
import { api } from '../api';
import { clearLocalData, getCached, setCached } from '../api/localData';
import { getToken, setToken, removeToken } from '../api/storage';

interface User {
  id: string | number;
  email: string;
  name: string;
  [key: string]: any;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  /** End session without wiping pending outbox (e.g. expired JWT during sync). */
  endSession: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeUser(data: any): User | null {
  if (!data) return null;
  if (data.user) return data.user as User;
  return data as User;
}

function decodeBase64(str: string): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  let output = "";
  let input = str.replace(/-/g, "+").replace(/_/g, "/");
  while (input.length % 4) {
    input += "=";
  }
  let i = 0;
  while (i < input.length) {
    const enc1 = chars.indexOf(input.charAt(i++));
    const enc2 = chars.indexOf(input.charAt(i++));
    const enc3 = chars.indexOf(input.charAt(i++));
    const enc4 = chars.indexOf(input.charAt(i++));
    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;
    output += String.fromCharCode(chr1);
    if (enc3 !== 64 && enc3 !== -1) {
      output += String.fromCharCode(chr2);
    }
    if (enc4 !== 64 && enc4 !== -1) {
      output += String.fromCharCode(chr3);
    }
  }
  try {
    return decodeURIComponent(
      output
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
  } catch {
    return output;
  }
}

function parseJwtPayload(token: string): { id?: string; exp?: number } | null {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const raw = decodeBase64(parts[1]);
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const endSession = async () => {
    setUser(null);
    await removeToken();
    // Keep cache + outbox so unsynced edits remain visible and can push after
    // the user logs in again. Intentional logout still wipes everything.
    try {
      await router.replace('/login');
    } catch {
      // no-op if navigation is unavailable
    }
  };

  /** Validates/refreshes profile with server in background without blocking splash screen */
  const validateSessionOnline = async () => {
    try {
      const response = await api.getMeOnline();
      const next = normalizeUser(response.data);
      if (next) {
        setUser(next);
      } else {
        await endSession();
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        await endSession();
      }
      // Offline / server unreachable: preserve local offline session
    }
  };

  const fetchCurrentUser = async (options?: { allowCachedFallback?: boolean }) => {
    try {
      // Always validate the token online — cached profile must not hide expiry.
      const response = await api.getMeOnline();
      const next = normalizeUser(response.data);
      if (next) {
        setUser(next);
        return;
      }
      await endSession();
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        await endSession();
        return;
      }

      // Offline / server unreachable: keep the session if we still have a
      // cached profile, otherwise clear.
      if (options?.allowCachedFallback !== false) {
        const cached = await getCached<any>('profile');
        const next = normalizeUser(cached);
        if (next) {
          setUser(next);
          return;
        }
      }

      console.warn('Failed to fetch current user profile:', err);
      await endSession();
    }
  };

  const checkAuth = async () => {
    try {
      const token = await getToken();
      if (!token) {
        setUser(null);
        return;
      }

      // Check if token is locally expired
      const payload = parseJwtPayload(token);
      if (payload?.exp && payload.exp * 1000 < Date.now()) {
        await endSession();
        return;
      }

      // Load cached profile from local data immediately so splash screen does not wait for server
      const cached = await getCached<any>('profile');
      const cachedUser = normalizeUser(cached);
      if (cachedUser) {
        setUser(cachedUser);
      } else if (payload?.id) {
        // Fallback user from token while background fetch runs
        setUser({ id: payload.id, email: '', name: '' });
      }

      // Validate/refresh session in background without blocking splash screen
      validateSessionOnline().catch(() => {});
    } catch (err) {
      console.warn('Error checking auth status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const previous = await getCached<any>('profile');
      const response = await api.login(email.trim(), password);
      const token = response.data?.token;
      if (!token) {
        throw new Error('No token returned from login response.');
      }
      await setToken(token);

      const loginUser = normalizeUser(response.data?.user ?? response.data);
      const prevId = previous?._id ?? previous?.id;
      const nextId = loginUser?._id ?? loginUser?.id;
      // Different account on this device — never mix caches or outbox.
      if (prevId && nextId && String(prevId) !== String(nextId)) {
        await clearLocalData();
      }

      if (loginUser) {
        await setCached('profile', loginUser);
        setUser(loginUser);
      } else {
        await fetchCurrentUser({ allowCachedFallback: false });
      }
    } catch (err) {
      setUser(null);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (email: string, password: string, name: string) => {
    setLoading(true);
    try {
      const response = await api.register(email.trim(), password, name.trim());
      const token = response.data?.token;
      if (token) {
        // A new account must not inherit data from whoever used the app before.
        await clearLocalData();
        await setToken(token);
        const registerUser = normalizeUser(response.data?.user ?? response.data);
        if (registerUser) {
          await setCached('profile', registerUser);
          setUser(registerUser);
        } else {
          await fetchCurrentUser({ allowCachedFallback: false });
        }
      }
    } catch (err) {
      setUser(null);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    setUser(null);

    try {
      await api.logout().catch(() => {});
    } catch {
      // Ignore network errors on logout
    } finally {
      await removeToken();
      // Intentional logout: wipe user-specific cache and pending mutations.
      await clearLocalData();
      setLoading(false);
      try {
        await router.replace('/login');
      } catch {
        // no-op if navigation is unavailable during logout
      }
    }
  };

  const refreshUser = async () => {
    await validateSessionOnline();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        endSession,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
