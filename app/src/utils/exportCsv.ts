import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { localToday } from "./format";

/** Share a CSV file on a phone, or download it in the browser. */
export async function shareCsv(name: string, csv: string): Promise<void> {
  const fileName = `${name}-${localToday()}.csv`;
  // The byte order mark makes Excel read non-English text correctly.
  const text = `\uFEFF${csv}`;

  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    dialogTitle: "Save or send your CSV",
  });
}
