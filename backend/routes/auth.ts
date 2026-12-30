import express from "express";

import { generateToken } from "../middleware/auth.js";
import User from "../models/User.js";
import { errorMessage } from "../utils/errors.js";

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Only strings reach a query, so a crafted object cannot act as an operator. */
const normalizeEmail = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const userPayload = (user: InstanceType<typeof User>) => ({
  _id: user._id,
  email: user.email,
  name: user.name,
  currency: user.currency,
  monthlyGoal: user.monthlyGoal,
  theme: user.theme,
});

router.post("/register", async (req, res) => {
  const { password, name } = req.body ?? {};
  const email = normalizeEmail(req.body?.email);
  if (!email || typeof password !== "string" || !password)
    return res
      .status(400)
      .json({ message: "Email and password are required." });
  if (!EMAIL_PATTERN.test(email))
    return res.status(400).json({ message: "Enter a valid email address." });
  if (password.length < 6)
    return res
      .status(400)
      .json({ message: "Password must be at least 6 characters." });
  try {
    if (await User.findOne({ email }))
      return res.status(409).json({ message: "Email already registered." });
    const user = await User.create({ email, password, name: name || "" });
    res
      .status(201)
      .json({ token: generateToken(user._id), user: userPayload(user) });
  } catch (error) {
    res.status(500).json({ message: errorMessage(error) });
  }
});

router.post("/login", async (req, res) => {
  const { password } = req.body ?? {};
  const email = normalizeEmail(req.body?.email);
  if (!email || typeof password !== "string" || !password)
    return res
      .status(400)
      .json({ message: "Email and password are required." });
  try {
    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password)))
      return res.status(401).json({ message: "Invalid email or password." });
    res.json({ token: generateToken(user._id), user: userPayload(user) });
  } catch (error) {
    res.status(500).json({ message: errorMessage(error) });
  }
});

router.post("/logout", (_req, res) =>
  res.json({ message: "Logged out successfully." }),
);

router.post("/forgot-password", (req, res) => {
  if (!normalizeEmail(req.body?.email))
    return res.status(400).json({ message: "Email is required." });
  // No email provider is configured, so never claim that a message was sent.
  res.status(501).json({
    message: "Password reset by email is not available yet.",
  });
});

router.get("/me", (req, res) => res.json(userPayload(req.user!)));

router.patch("/profile", async (req, res) => {
  const {
    name,
    email,
    currency,
    monthlyGoal,
    theme,
    password,
    currentPassword,
  } = req.body ?? {};
  try {
    const user = await User.findById(req.user!._id);
    if (!user) return res.status(404).json({ message: "User not found." });
    if (name !== undefined) user.name = name;
    if (currency !== undefined) user.currency = currency;
    if (monthlyGoal !== undefined) user.monthlyGoal = monthlyGoal;
    if (theme !== undefined) user.theme = theme;

    const nextEmail =
      typeof email === "string" ? email.trim().toLowerCase() : undefined;
    if (nextEmail !== undefined && nextEmail !== user.email) {
      if (!EMAIL_PATTERN.test(nextEmail)) {
        return res.status(400).json({ message: "Enter a valid email address." });
      }
      if (!currentPassword) {
        return res
          .status(400)
          .json({ message: "Current password required to change email." });
      }
      if (!(await user.comparePassword(currentPassword))) {
        return res
          .status(401)
          .json({ message: "Current password is incorrect." });
      }
      if (await User.findOne({ email: nextEmail })) {
        return res.status(409).json({ message: "Email already registered." });
      }
      user.email = nextEmail;
    }

    if (password) {
      if (typeof password !== "string" || password.length < 6)
        return res
          .status(400)
          .json({ message: "Password must be at least 6 characters." });
      if (!currentPassword)
        return res.status(400).json({ message: "Current password required." });
      if (!(await user.comparePassword(currentPassword)))
        return res
          .status(401)
          .json({ message: "Current password is incorrect." });
      user.password = password;
    }
    await user.save();
    res.json(userPayload(user));
  } catch (error) {
    res.status(500).json({ message: errorMessage(error) });
  }
});

export default router;
