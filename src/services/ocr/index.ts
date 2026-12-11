import type { OCRResult, OCRTextRegion } from '../../types';
type Worker = import('tesseract.js').Worker;
let worker: Worker | null = null;
let creating: Promise<Worker> | null = null;
let busy = false;
let generation = 0;
let initMs = 0;
let report: (status: string, progress: number) => void = () => {};
async function ensureWorker(language: string): Promise<Worker> {
  if (worker) return worker;
  if (!creating) {
    const current = generation; const begin = performance.now();
    creating = import('tesseract.js').then(({ createWorker }) => createWorker(language, undefined, { logger: m => report(m.status, m.progress ?? 0) }))
      .then(async w => { if (current !== generation) { await w.terminate(); throw new Error('OCR was cancelled.'); } initMs = performance.now() - begin; worker = w; return w; })
      .catch(e => { creating = null; throw e; });
  }
  return creating;
}
export const ocrEngine = {
  async recognize(image: Blob, language = 'eng', onProgress?: (status: string, progress: number) => void): Promise<OCRResult> {
    if (busy) throw new Error('OCR is already running.');
    busy = true; report = onProgress || (() => {});
    const current = generation; const warm = !!worker;
    try {
      const w = await ensureWorker(language); const start = performance.now();
      const result = await w.recognize(image, {}, { blocks: true });
      if (current !== generation) throw new Error('OCR was cancelled.');
      const regions: OCRTextRegion[] = [];
      for (const block of result.data.blocks || []) {
        regions.push({ text: block.text, confidence: block.confidence, bbox: block.bbox, level: 'block' });
        for (const paragraph of block.paragraphs || []) for (const line of paragraph.lines || []) {
          regions.push({ text: line.text, confidence: line.confidence, bbox: line.bbox, level: 'line' });
          for (const word of line.words || []) regions.push({ text: word.text, confidence: word.confidence, bbox: word.bbox, level: 'word' });
        }
      }
      return { text: result.data.text, confidence: result.data.confidence, regions, initializationMs: warm ? 0 : initMs, processingMs: performance.now() - start };
    } finally { busy = false; report = () => {}; }
  },
  async reset() { generation++; const old = worker; worker = null; creating = null; initMs = 0; await old?.terminate(); },
  isBusy: () => busy
};
