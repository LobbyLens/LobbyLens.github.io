export const fontOptions = [
  { id: 'inter', label: 'Inter', family: 'Inter' },
  { id: 'bpmf-huninn', label: 'Bpmf Huninn', family: '"Bpmf Huninn"' },
  { id: 'sarala', label: 'Sarala', family: 'Sarala' },
  { id: 'ysabeau-office', label: 'Ysabeau Office', family: '"Ysabeau Office"' },
  { id: 'sn-pro', label: 'SN Pro', family: '"SN Pro"' },
  { id: 'google-sans', label: 'Google Sans', family: '"Google Sans"' },
  { id: 'open-sans', label: 'Open Sans', family: '"Open Sans"' },
  { id: 'noto-sans', label: 'Noto Sans', family: '"Noto Sans"' },
  { id: 'lato', label: 'Lato', family: 'Lato' },
  { id: 'dm-sans', label: 'DM Sans', family: '"DM Sans"' },
  { id: 'rubik', label: 'Rubik', family: 'Rubik' },
  { id: 'outfit', label: 'Outfit', family: 'Outfit' }
] as const;

export const colorOptions = [
  { id: 'navy', label: 'Navy', hex: '#1E3A5F', hover: '#162D4A', soft: '#EAF0F6', focus: '#52769E', ring: '#DCE7F2', contrast: '#FFFFFF', text: '#1E3A5F' },
  { id: 'teal', label: 'Teal', hex: '#0F766E', hover: '#0B5E58', soft: '#E7F4F1', focus: '#1C9187', ring: '#D7F0EC', contrast: '#FFFFFF', text: '#0F766E' },
  { id: 'gold', label: 'Gold', hex: '#A88811', hover: '#B9971A', soft: '#FBF5DC', focus: '#A88811', ring: '#F6EFCB', contrast: '#111827', text: '#675309' },
  { id: 'coral', label: 'Coral', hex: '#D76F4E', hover: '#E17F61', soft: '#FFF0EA', focus: '#D76F4E', ring: '#FBE0D4', contrast: '#111827', text: '#9B3E25' }
] as const;

export type FontId = (typeof fontOptions)[number]['id'];
export type ColorId = (typeof colorOptions)[number]['id'];
export type Appearance = { font: FontId; color: ColorId };

const storageKey = 'lobbylens-appearance-v1';
const defaults: Appearance = { font: 'inter', color: 'teal' };
let current: Appearance = defaults;

export function readAppearance(): Appearance {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return defaults;
    const parsed = JSON.parse(saved) as Partial<Appearance>;
    return {
      font: fontOptions.some(option => option.id === parsed.font) ? parsed.font as FontId : defaults.font,
      color: colorOptions.some(option => option.id === parsed.color) ? parsed.color as ColorId : defaults.color
    };
  } catch { return current; }
}

export function applyAppearance(appearance: Appearance) {
  current = appearance;
  const font = fontOptions.find(option => option.id === appearance.font) ?? fontOptions[0];
  const color = colorOptions.find(option => option.id === appearance.color) ?? colorOptions[1];
  const root = document.documentElement;
  root.style.setProperty('--app-font-family', font.family);
  root.style.setProperty('--color-primary', color.hex);
  root.style.setProperty('--color-primary-hover', color.hover);
  root.style.setProperty('--color-primary-soft', color.soft);
  root.style.setProperty('--color-primary-focus', color.focus);
  root.style.setProperty('--color-primary-focus-ring', color.ring);
  root.style.setProperty('--color-primary-contrast', color.contrast);
  root.style.setProperty('--color-primary-text', color.text);
  root.dataset.font = font.id;
  root.dataset.color = color.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color.hex);
}

export function saveAppearance(appearance: Appearance) {
  applyAppearance(appearance);
  try { localStorage.setItem(storageKey, JSON.stringify(appearance)); }
  catch { /* The active page still uses the selection if browser storage is unavailable. */ }
}

export function initializeAppearance() {
  applyAppearance(readAppearance());
  const sync = () => applyAppearance(readAppearance());
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) sync();
  });
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync();
  });
}
