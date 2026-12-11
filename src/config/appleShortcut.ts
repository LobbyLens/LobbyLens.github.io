export const APPLE_SHORTCUT_URL = 'shortcuts://run-shortcut?name=Scan%20Parcel';
export const APPLE_OCR_PATH = `${import.meta.env.BASE_URL}scan/apple-ocr`;

export function textFromShortcutHash(hash: string): string | null {
  if (!hash.startsWith('#')) return null;
  const params = new URLSearchParams(hash.slice(1));
  return params.has('ocr') ? params.get('ocr') : null;
}
