export const APPLE_SHORTCUT_URL = 'shortcuts://run-shortcut?name=LobbyLens';
export const APPLE_SHORTCUT_INSTALL_URL = 'https://www.icloud.com/shortcuts/522f2aadc8c54069aedcb00fd37e35f4';
export const APPLE_OCR_PATH = `${import.meta.env.BASE_URL}scan/apple-ocr`;

export function textFromShortcutHash(hash: string): string | null {
  if (!hash.startsWith('#ocr=')) return null;
  const value = hash.slice('#ocr='.length);
  try { return decodeURIComponent(value); }
  catch { return value; }
}
