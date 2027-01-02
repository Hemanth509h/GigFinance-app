import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native";

export function SearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.box}>
      <Ionicons name="search-outline" size={16} color="#64748b" />
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#64748b"
        autoCorrect={false}
      />
      {value ? (
        <TouchableOpacity onPress={() => onChange("")} hitSlop={8}>
          <Ionicons name="close-circle" size={16} color="#64748b" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2b3a4e",
    backgroundColor: "#172233",
  },
  input: { flex: 1, minHeight: 44, color: "#f8fafc", fontSize: 14 },
});
