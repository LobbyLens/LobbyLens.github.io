import { APPLE_OCR_PATH, APPLE_SHORTCUT_URL } from '../config/appleShortcut';

// Browser image OCR is parked in ScanBrowserOCR.tsx while Apple OCR is the only scan path.
export function ScanPage() {
  return <>
    <div className="page-head"><div><div className="eyebrow">Parcel intake</div><h1>Scan a parcel</h1><p>Capture a shipping label with Apple Shortcuts, then review and register the extracted details.</p></div></div>
    <div className="card apple-ocr-entry"><div className="card-header"><h2 className="m-0">Apple OCR</h2><span className="badge blue">SHORTCUTS</span></div><div className="card-body stack">
      <p className="muted small" style={{ margin: 0 }}>The Scan Parcel shortcut takes the photo and reads its text on your iPhone. LobbyLens extracts courier, address and resident details when the shortcut returns.</p>
      <div className="actions"><a className="button primary" href={APPLE_SHORTCUT_URL}>Scan with Apple OCR</a><a className="button" href={APPLE_OCR_PATH}>Open Apple OCR page</a></div>
    </div></div>
  </>;
}
