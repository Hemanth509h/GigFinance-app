import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { getCached, setCached } from "../api/localData";
import { budgetProgress } from "../utils/insights";
import { FormActions, FormField, FormInput } from "./ui/FormControls";
import { FormModal } from "./ui/FormModal";
import { toast } from "./ui/Toast";

/** Kept on this device only; a sync never touches it, logout clears it. */
const BUDGETS_KEY = "category-budgets";

export function CategoryBudgets({
  categories,
  expenses,
  month,
  format,
}: {
  categories: string[];
  expenses: any[];
  month: string;
  format: (value: number) => string;
}) {
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    getCached<Record<string, number>>(BUDGETS_KEY)
      .then((stored) => setBudgets(stored ?? {}))
      .catch(() => {});
  }, []);

  const open = () => {
    setDraft(
      Object.fromEntries(
        Object.entries(budgets).map(([key, value]) => [key, String(value)]),
      ),
    );
    setEditing(true);
  };

  const save = async () => {
    const next: Record<string, number> = {};
    for (const category of categories) {
      const text = (draft[category] ?? "").trim();
      if (!text) continue;
      const limit = Number(text);
      if (!(limit >= 0)) {
        toast.error(`Enter a number for ${category}.`);
        return;
      }
      if (limit > 0) next[category] = limit;
    }
    try {
      await setCached(BUDGETS_KEY, next);
      setBudgets(next);
      setEditing(false);
    } catch {
      toast.error("Could not save your budgets.");
    }
  };

  const rows = budgetProgress(budgets, expenses, month);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Monthly budgets</Text>
        <TouchableOpacity onPress={open} hitSlop={8}>
          <Text style={styles.link}>{rows.length ? "Edit" : "Set limits"}</Text>
        </TouchableOpacity>
      </View>

      {rows.length === 0 ? (
        <Text style={styles.hint}>
          Set a limit per category to see how much is left each month.
        </Text>
      ) : (
        rows.map((row) => (
          <View key={row.category} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.category}>{row.category}</Text>
              <Text style={[styles.value, row.over && styles.over]}>
                {format(row.spent)} of {format(row.limit)}
                {row.over ? ` · ${format(row.spent - row.limit)} over` : ""}
              </Text>
            </View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${row.ratio * 100}%`,
                    backgroundColor: row.over
                      ? "#ef4444"
                      : row.ratio > 0.8
                        ? "#f59e0b"
                        : "#10b981",
                  },
                ]}
              />
            </View>
          </View>
        ))
      )}

      <FormModal
        visible={editing}
        title="Monthly budgets"
        subtitle="Leave a category empty for no limit."
        onClose={() => setEditing(false)}
      >
        {categories.map((category) => (
          <FormField key={category} label={category}>
            <FormInput
              keyboardType="decimal-pad"
              value={draft[category] ?? ""}
              onChangeText={(value) =>
                setDraft((current) => ({ ...current, [category]: value }))
              }
              placeholder="No limit"
            />
          </FormField>
        ))}
        <FormActions
          submitLabel="Save budgets"
          onSubmit={save}
          onCancel={() => setEditing(false)}
        />
      </FormModal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    marginBottom: 16,
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2b3a4e",
    backgroundColor: "#172233",
  },
  header: { flexDirection: "row", justifyContent: "space-between" },
  title: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  link: { color: "#38bdf8", fontSize: 13, fontWeight: "700" },
  hint: { color: "#94a3b8", fontSize: 13 },
  row: { gap: 6 },
  rowText: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  category: { color: "#cbd5e1", fontSize: 13, fontWeight: "600" },
  value: { color: "#94a3b8", fontSize: 12, flexShrink: 1, textAlign: "right" },
  over: { color: "#fca5a5" },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    backgroundColor: "#0f1d2d",
  },
  fill: { height: 6, borderRadius: 3 },
});
