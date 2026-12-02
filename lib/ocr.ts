import { parseWrapped, mergeParsed, type ParsedTwin } from "./parseWrapped";
import { parseTopSongs, mergeSongs, type ParsedSong } from "./parseTopList";

// Screenshots are read in the browser and never leave the device.
// Dark app screens OCR much better inverted and contrast-stretched, so each
// image is cleaned up on a canvas first.
async function preprocess(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;

  const gray = new Uint8ClampedArray(d.length / 4);
  let sum = 0;
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    gray[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    sum += gray[j];
  }
  const invert = sum / gray.length < 128;

  // Contrast stretch between the 2nd and 98th percentile.
  const hist = new Array(256).fill(0);
  for (const g of gray) hist[invert ? 255 - g : g]++;
  const cut = gray.length * 0.02;
  let lo = 0, hi = 255, acc = 0;
  while (lo < 255 && (acc += hist[lo]) < cut) lo++;
  acc = 0;
  while (hi > 0 && (acc += hist[hi]) < cut) hi--;
  const range = Math.max(1, hi - lo);

  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const g = invert ? 255 - gray[j] : gray[j];
    const v = Math.max(0, Math.min(255, ((g - lo) * 255) / range));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

async function ocrTexts(files: File[], onProgress?: (msg: string) => void): Promise<string[]> {
  const { createWorker, PSM } = await import("tesseract.js");
  onProgress?.("Loading text reader...");
  // Japanese is included because song titles often are; add "kor" or
  // "chi_sim" here if your audience needs them.
  const worker = await createWorker(["eng", "jpn"]);
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN });
  const texts: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      onProgress?.(`Reading screenshot ${i + 1} of ${files.length}...`);
      const { data } = await worker.recognize(await preprocess(files[i]));
      texts.push(data.text);
    }
  } finally {
    await worker.terminate();
  }
  return texts;
}

export async function readWrappedScreenshots(files: File[], onProgress?: (msg: string) => void): Promise<ParsedTwin> {
  const texts = await ocrTexts(files, onProgress);
  return texts.reduce<ParsedTwin>((acc, t) => mergeParsed(acc, parseWrapped(t)), {});
}

export async function readTopSongScreenshots(files: File[], onProgress?: (msg: string) => void): Promise<ParsedSong[]> {
  const texts = await ocrTexts(files, onProgress);
  return mergeSongs(texts.map(parseTopSongs));
}
