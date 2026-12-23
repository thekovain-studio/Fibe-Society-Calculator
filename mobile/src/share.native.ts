import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

/** Makes the PDF, gives it a readable name and opens the phone's share sheet. */
export const shareStatement = async (html: string, name: string, title: string): Promise<void> => {
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const named = new File(Paths.cache, name);
  if (named.exists) named.delete();
  new File(uri).copy(named);
  await Sharing.shareAsync(named.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: title,
  });
};
