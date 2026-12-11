import type { ImageOptions } from '../../types';
export interface Crop { x: number; y: number; width: number; height: number }
export interface ImageRect { left: number; top: number; width: number; height: number }
export type CropHandle = 'move' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export function visibleImageCrop(image: ImageRect, viewport: ImageRect): Crop {
  if (image.width <= 0 || image.height <= 0) return { x: 0, y: 0, width: 1, height: 1 };
  const x = clamp((viewport.left - image.left) / image.width, 0, 1);
  const y = clamp((viewport.top - image.top) / image.height, 0, 1);
  const right = clamp((viewport.left + viewport.width - image.left) / image.width, 0, 1);
  const bottom = clamp((viewport.top + viewport.height - image.top) / image.height, 0, 1);
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}
export function intersectCrops(a: Crop, b: Crop): Crop {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return { x, y, width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x), height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y) };
}
export function adjustCrop(crop: Crop, handle: CropHandle, dx: number, dy: number): Crop {
  const minimum = 0.1;
  if (handle === 'move') return { ...crop, x: clamp(crop.x + dx, 0, 1 - crop.width), y: clamp(crop.y + dy, 0, 1 - crop.height) };
  let left = crop.x, right = crop.x + crop.width, top = crop.y, bottom = crop.y + crop.height;
  if (handle.includes('w')) left = clamp(left + dx, 0, right - minimum);
  if (handle.includes('e')) right = clamp(right + dx, left + minimum, 1);
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - minimum);
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + minimum, 1);
  return { x: left, y: top, width: right - left, height: bottom - top };
}
export function resizedDimensions(width: number, height: number, maxDimension: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, Math.max(1, maxDimension) / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
export async function preprocessImage(file: Blob, options: ImageOptions, rotation = 0, crop?: Crop): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url; await img.decode();
    const box = crop || { x: 0, y: 0, width: 1, height: 1 };
    const sx = Math.round(img.naturalWidth * box.x), sy = Math.round(img.naturalHeight * box.y);
    const sw = Math.max(1, Math.round(img.naturalWidth * box.width)), sh = Math.max(1, Math.round(img.naturalHeight * box.height));
    const { width: w, height: h } = resizedDimensions(sw, sh, options.maxDimension);
    const rotated = rotation % 180 !== 0;
    const canvas = document.createElement('canvas'); canvas.width = rotated ? h : w; canvas.height = rotated ? w : h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) throw new Error('Canvas is unavailable.');
    ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(rotation * Math.PI / 180); ctx.drawImage(img, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    if (options.grayscale || options.contrast || options.threshold) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const d = pixels.data; let gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (options.contrast) gray = Math.max(0, Math.min(255, (gray - 128) * 1.35 + 128));
        if (options.threshold) gray = gray > 150 ? 255 : 0;
        if (options.grayscale || options.threshold) d[i] = d[i + 1] = d[i + 2] = gray;
        else if (options.contrast) for (let channel = 0; channel < 3; channel++) d[i + channel] = Math.max(0, Math.min(255, (d[i + channel] - 128) * 1.35 + 128));
      }
      ctx.putImageData(pixels, 0, 0);
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image conversion failed.')), 'image/png'));
    canvas.width = 0; canvas.height = 0;
    return { blob, width: rotated ? h : w, height: rotated ? w : h };
  } finally { URL.revokeObjectURL(url); img.src = ''; }
}
