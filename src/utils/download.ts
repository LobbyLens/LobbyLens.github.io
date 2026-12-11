export function downloadBlob(filename: string, blob: Blob) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
export function downloadJson(filename: string, value: unknown) { downloadBlob(filename, new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })); }
export function csvCell(v: unknown) { const s = String(v ?? ''); return `"${s.replace(/"/g, '""')}"`; }
export function downloadCsv(filename: string, columns: string[], rows: unknown[][]) { downloadBlob(filename, new Blob([[columns, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); }
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i]; if (ch === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; } else if (ch === ',' && !quoted) { row.push(cell); cell = ''; } else if ((ch === '\n' || ch === '\r') && !quoted) { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; } else cell += ch; }
  row.push(cell); if (row.some(Boolean)) rows.push(row); return rows;
}
