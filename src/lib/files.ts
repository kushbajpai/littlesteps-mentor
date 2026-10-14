// Browser helpers for files: saving (share sheet on phones, download elsewhere), the A4 practice
// sheet picture, and shrinking a photo before it's sent to be read.
import {
  A4_PRINT,
  drawPractice,
  pngWithDpi,
  practiceSpec,
  type SheetKind,
  type SheetOptions,
} from "@/lib/engine";

// On phones the share sheet lets parents save to Photos or Files; elsewhere it's a normal download.
export async function saveFile(
  blob: Blob,
  filename: string,
): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  const touch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  if (touch && nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: filename });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}

// The practice sheet as an A4 PNG: 2480 x 3508 pixels, marked as 300 dpi so it prints at 21 x 29.7 cm.
export async function practicePng(
  kind: SheetKind,
  seed: string,
  childName: string,
  opts?: SheetOptions,
): Promise<Blob> {
  const spec = practiceSpec(kind, seed, childName, opts);
  const { width, height, dpi } = A4_PRINT;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  drawPractice(ctx, spec, width / spec.w, height / spec.h);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"),
  );
  try {
    return new Blob([pngWithDpi(await blob.arrayBuffer(), dpi)], { type: "image/png" });
  } catch {
    return blob;
  } // still a full-size A4 picture, just without the print-size note
}

// Shrinks a photo to at most 1600 px on its longest side as a JPEG data URL (keeps uploads small).
export async function photoToDataUrl(file: File, maxSide = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}
