import { LIMITS, pictureType, type Picture } from "./server/reports";

/** Browser preview: opens the browser's print window, which can save a PDF. */
export const shareStatement = async (html: string, name: string, title: string): Promise<void> => {
  void name;
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.srcdoc = html;
  await new Promise((resolve) => {
    frame.onload = resolve;
    document.body.append(frame);
  });
  frame.contentWindow?.print();
  setTimeout(() => frame.remove(), 60_000);
};

/** The browser keeps no copy. */
export const clearShared = () => {};

export const shareBackup = async (text: string, name: string, title: string): Promise<void> => {
  void title;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};

export const pickBackup = (): Promise<string | null> =>
  new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) file.text().then(resolve, reject);
      else resolve(null);
    };
    input.click();
  });

/** A picture the person picks. */
export const pickPicture = (): Promise<Picture | "tooBig" | "notPicture" | null> =>
  new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg";
    input.oncancel = () => resolve(null);
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (file.size > LIMITS.picture) return resolve("tooBig");
      try {
        const type = pictureType(new Uint8Array(await file.slice(0, 4).arrayBuffer()));
        const name = type === "image/png" ? "screenshot.png" : "screenshot.jpg";
        resolve(type ? { name, type, uri: URL.createObjectURL(file), part: new File([file], name, { type }) } : "notPicture");
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
