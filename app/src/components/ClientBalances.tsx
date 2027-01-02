import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { clientBalances } from "../utils/insights";

const SHOWN = 5;

/** Who still owes money, counting unpaid jobs from every month. */
export function ClientBalances({
  logs,
  format,
}: {
  logs: any[];
  format: (value: number) => string;
}) {
  const [showAll, setShowAll] = useState(false);
  const owing = clientBalances(logs).filter((row) => row.outstanding > 0);
  const total = owing.reduce((sum, row) => sum + row.outstanding, 0);
  if (owing.length === 0) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Who owes you</Text>
        <Text style={styles.total}>{format(total)} in all months</Text>
      </View>
      {(showAll ? owing : owing.slice(0, SHOWN)).map((row) => (
        <View key={row.client.toLowerCase()} style={styles.row}>
          <View style={styles.left}>
            <Text style={styles.client} numberOfLines={1}>
              {row.client}
            </Text>
            <Text style={styles.detail}>
              {row.openJobs} unpaid job{row.openJobs === 1 ? "" : "s"}
              {row.oldestUnpaid ? ` · oldest ${row.oldestUnpaid}` : ""}
            </Text>
          </View>
          <Text style={styles.due}>{format(row.outstanding)}</Text>
        </View>
      ))}
      {owing.length > SHOWN ? (
        <TouchableOpacity onPress={() => setShowAll((value) => !value)}>
          <Text style={styles.link}>
            {showAll ? "Show fewer" : `Show all ${owing.length} clients`}
          </Text>
        </TouchableOpacity>
      ) : null}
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
  header: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  title: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  total: { color: "#f59e0b", fontSize: 13, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  left: { flex: 1 },
  client: { color: "#f8fafc", fontSize: 14, fontWeight: "600" },
  detail: { color: "#94a3b8", fontSize: 12 },
  due: { color: "#f59e0b", fontSize: 14, fontWeight: "700" },
  link: { color: "#38bdf8", fontSize: 13, fontWeight: "700" },
});
