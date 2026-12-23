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
