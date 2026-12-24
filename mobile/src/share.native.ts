import { Directory, File, Paths } from "expo-file-system";
import { LIMITS, pictureType, type Picture } from "./server/reports";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

const statements = () => new Directory(Paths.cache, "statements");

/** Removes the copies of PDFs and backups the phone needed for sharing. */
export const clearShared = () => {
  try {
    const folder = statements();
    if (folder.exists) folder.delete();
  } catch {
    // tried again the next time the app opens
  }
};

/** Writes the backup and opens the phone's share sheet, so the person chooses where it goes. */
export const shareBackup = async (text: string, name: string, title: string): Promise<void> => {
  clearShared();
  const folder = statements();
  folder.create({ intermediates: true, idempotent: true });
  const file = new File(folder, name);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: title });
};

const TOO_BIG = 20_000_000;
/** The text of a file the person picks, or null if they change their mind. */
export const pickBackup = async (): Promise<string | null> => {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return picked.result.size > TOO_BIG ? "" : picked.result.text();
};

/** A picture the person picks. The app sees no other picture on the phone. */
export const pickPicture = async (): Promise<Picture | "tooBig" | "notPicture" | null> => {
  const picked = await File.pickFileAsync({ mimeTypes: ["image/png", "image/jpeg"] });
  if (picked.canceled) return null;
  const file = picked.result;
  if (file.size > LIMITS.picture) return "tooBig";
  const bytes = await file.bytes();
  const type = pictureType(bytes);
  if (!type) return "notPicture";
  if (bytes.length > LIMITS.picture) return "tooBig";
  const name = type === "image/png" ? "screenshot.png" : "screenshot.jpg";
  // The app's own network code accepts anything that gives its bytes.
  return { name, type, uri: file.uri, part: { name, type, bytes: async () => bytes } };
};

/** Makes the PDF, gives it a readable name and opens the phone's share sheet. */
export const shareStatement = async (html: string, name: string, title: string): Promise<void> => {
  clearShared();
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const folder = statements();
  folder.create({ intermediates: true, idempotent: true });
  const named = new File(folder, name);
  // Moved, not copied, so no second copy is left behind.
  await new File(uri).move(named, { overwrite: true });
  await Sharing.shareAsync(named.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: title,
  });
};
