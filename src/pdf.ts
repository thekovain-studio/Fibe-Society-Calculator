import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { StatementSection } from "./statement";

/** A4 at 150 dots an inch. */
const PAGE = { width: 1240, height: 1754, margin: 100 };
const FONT = '"Inter", "Noto Sans Devanagari", system-ui, sans-serif';

interface PageImage {
  jpeg: Uint8Array;
  width: number;
  height: number;
}

/**
 * Wraps page pictures in a PDF. Pages are drawn first because the browser can
 * shape Hindi and the rupee sign, which plain PDF fonts cannot.
 */
export const buildPdf = (pages: PageImage[]): Uint8Array => {
  const text = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === "string" ? text.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: () => void) => {
    offsets[id] = length;
    add(`${id} 0 obj\n`);
    body();
    add("\nendobj\n");
  };

  add("%PDF-1.4\n");
  object(1, () => add("<< /Type /Catalog /Pages 2 0 R >>"));
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  object(2, () => add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`));
  pages.forEach((page, i) => {
    const id = 3 + i * 3;
    const draw = "q 595 0 0 842 0 0 cm /Im Do Q";
    object(id, () =>
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${id + 1} 0 R ` +
          `/Resources << /XObject << /Im ${id + 2} 0 R >> >> >>`
      )
    );
    object(id + 1, () => add(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    object(id + 2, () => {
      add(
        `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`
      );
      add(page.jpeg);
      add("\nendstream");
    });
  });

  const start = length;
  const count = 3 + pages.length * 3;
  add(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) add(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  add(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);

  const pdf = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    pdf.set(part, at);
    at += part.length;
  }
  return pdf;
};

const drawPages = (title: string, sections: StatementSection[], footer: string): HTMLCanvasElement[] => {
  const pages: HTMLCanvasElement[] = [];
  const { width, height, margin } = PAGE;
  const right = width - margin;
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  const write = (value: string, x: number, size: number, weight: number, color = "#0e0e10") => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const line = (color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(margin, y, right - margin, 2);
  };
  /** Shortens text that would run into the amount beside it. */
  const fit = (value: string, room: number) => {
    if (ctx.measureText(value).width <= room) return value;
    let short = value;
    while (short && ctx.measureText(`${short}…`).width > room) short = short.slice(0, -1);
    return `${short}…`;
  };
  const newPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    pages.push(canvas);
    ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    y = height - 70;
    write(footer, margin, 20, 400, "#626268");
    y = margin + 30;
  };

  newPage();
  write(title, margin, 44, 600);
  y += 60;
  for (const section of sections) {
    // Keep a heading together with at least its first two lines.
    if (y + 150 > height - 130) newPage();
    y += 24;
    write(section.title, margin, 26, 600);
    y += 16;
    line("#0e0e10");
    y += 42;
    for (const row of section.rows) {
      if (y > height - 130) newPage();
      const weight = row.strong ? 600 : 400;
      const size = row.strong ? 30 : 24;
      if (row.strong) y += 10;
      ctx.font = `${weight} ${size}px ${FONT}`;
      const value = fit(row.value, (right - margin) * 0.6);
      const valueWidth = ctx.measureText(value).width;
      write(fit(row.label, right - margin - valueWidth - 30), margin, size, weight, row.strong ? "#0e0e10" : "#4c4c52");
      write(value, right - valueWidth, size, weight);
      y += row.strong ? 46 : 38;
    }
  }
  return pages;
};

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<PageImage>((resolve, reject) =>
    canvas.toBlob(
      async (blob) =>
        blob
          ? resolve({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height })
          : reject(new Error("Could not draw the page")),
      "image/jpeg",
      0.92
    )
  );

export const makeStatementPdf = async (
  title: string,
  sections: StatementSection[],
  footer: string
): Promise<Uint8Array> => {
  await document.fonts?.ready;
  return buildPdf(await Promise.all(drawPages(title, sections, footer).map(toJpeg)));
};

const toBase64 = (bytes: Uint8Array): string => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

/** Closing the share sheet is a choice, not a failure. */
const wasCancelled = (e: unknown) => e instanceof Error && (e.name === "AbortError" || /cancel/i.test(e.message));

/** Opens the phone's share sheet. In a computer browser the file is downloaded. */
export const sharePdf = async (pdf: Uint8Array, name: string, title: string): Promise<"shared" | "saved" | "cancelled"> => {
  try {
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({ path: name, data: toBase64(pdf), directory: Directory.Cache });
      await Share.share({ title, files: [uri] });
      return "shared";
    }
    const file = new File([pdf as BlobPart], name, { type: "application/pdf" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ title, files: [file] });
      return "shared";
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return "saved";
  } catch (e) {
    if (wasCancelled(e)) return "cancelled";
    throw e;
  }
};
