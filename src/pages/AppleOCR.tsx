import { useEffect, useRef, useState } from 'react';
import { APPLE_OCR_PATH, APPLE_SHORTCUT_URL, textFromShortcutHash } from '../config/appleShortcut';
import { APP_NAME } from '../config/app';
import { ParcelConfirmation, type ConfirmationDraft } from '../components/ParcelConfirmation';
import { storage } from '../services/storage';
import { analyzeLabelText } from '../services/labelAnalysis';
import type { AppData } from '../App';
import type { ExtractedLabelFields, Parcel } from '../types';

type AppleData = Pick<AppData, 'settings' | 'couriers' | 'residents' | 'parcels'>;
type Stage = 'source' | 'results' | 'done';
type Snapshot = { stage: Stage; rawText: string; original: ExtractedLabelFields | null; draft?: ConfirmationDraft; registered: Parcel | null };
const draftKey = 'lobbylens-apple-ocr-draft';
const dataPromise: Promise<AppleData> = Promise.all([storage.settings(), storage.couriers(), storage.residents(), storage.parcels()])
  .then(([settings, couriers, residents, parcels]) => ({ settings, couriers, residents, parcels }));

function logDuration(phase: string, startedAt: number, extra?: Record<string, unknown>) {
  console.info('[LobbyLens Apple OCR]', phase, { durationMs: Math.round((performance.now() - startedAt) * 10) / 10, ...extra });
}

function restoreSnapshot(): Snapshot {
  const empty: Snapshot = { stage: 'source', rawText: '', original: null, registered: null };
  if (textFromShortcutHash(window.location.hash) !== null) return empty;
  try {
    const saved = sessionStorage.getItem(draftKey);
    if (!saved) return empty;
    const snapshot = JSON.parse(saved) as Snapshot;
    if (!['source', 'results', 'done'].includes(snapshot.stage) || typeof snapshot.rawText !== 'string') return empty;
    return snapshot;
  } catch { return empty; }
}

function persistSnapshot(snapshot: Snapshot) {
  try { sessionStorage.setItem(draftKey, JSON.stringify(snapshot)); }
  catch { /* Safari may disable session storage; the live page still retains its state. */ }
}

export function AppleOCRPage() {
  const returnUrl = `${window.location.origin}${APPLE_OCR_PATH}/`;
  const automaticReturnPrefix = `${returnUrl}#ocr=`;
  const [initial] = useState(restoreSnapshot);
  const [data, setData] = useState<AppleData | null>(null);
  const [stage, setStage] = useState<Stage>(initial.stage);
  const [rawText, setRawText] = useState(initial.rawText);
  const [original, setOriginal] = useState<ExtractedLabelFields | null>(initial.original);
  const [draft, setDraft] = useState<ConfirmationDraft | undefined>(initial.draft);
  const [registered, setRegistered] = useState<Parcel | null>(initial.registered);
  const [scanKey, setScanKey] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);
  const scanGeneration = useRef(0);
  const snapshotRef = useRef<Snapshot>({ stage, rawText, original, draft, registered });
  snapshotRef.current = { stage, rawText, original, draft, registered };

  useEffect(() => {
    logDuration('page initialization', 0);
    const startedAt = performance.now();
    void dataPromise.then(value => { setData(value); logDuration('local data ready', startedAt); })
      .catch(() => setError('Browser storage could not be opened. Check private browsing or storage permissions.'));
  }, []);

  useEffect(() => { persistSnapshot(snapshotRef.current); }, [stage, rawText, original, draft, registered]);

  async function extractText(text: string) {
    const generation = ++scanGeneration.current;
    const raw = text.trim();
    if (!raw) { setError('No OCR text was found. The clipboard is empty, or the shortcut did not include label text. Paste it below or update the shortcut return link.'); return; }
    setRawText(text);
    try {
      const currentData = await dataPromise;
      if (generation !== scanGeneration.current) return;
      const { fields, residentMatch, timings } = analyzeLabelText(raw, currentData.settings, currentData.couriers, currentData.residents);
      console.info('[LobbyLens Apple OCR] courier classification', { durationMs: timings.classificationMs });
      console.info('[LobbyLens Apple OCR] field extraction', { durationMs: timings.fieldExtractionMs });
      console.info('[LobbyLens Apple OCR] resident matching', { durationMs: timings.residentMatchingMs });
      if (!fields.unit && !fields.street && !fields.postalCode && !fields.trackingNumber && residentMatch.status === 'unresolved') {
        setError('No parcel details could be extracted. Check the text and scan or paste again.'); return;
      }
      setOriginal(fields); setDraft(undefined); setScanKey(key => key + 1); setError(''); setStage('results');
    } catch { setError('Local data could not be loaded. Refresh the page and retry.'); }
  }

  useEffect(() => {
    function consumeShortcutText() {
      const text = textFromShortcutHash(window.location.hash);
      if (text === null) return;
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
      if (text.trim()) void extractText(text);
      else setError('The shortcut returned with no OCR text. Check its Recognized Text variable and URL Encode action.');
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') persistSnapshot(snapshotRef.current);
      else consumeShortcutText();
    }
    function onPageShow() { consumeShortcutText(); }
    consumeShortcutText();
    window.addEventListener('hashchange', consumeShortcutText);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('hashchange', consumeShortcutText);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  async function pasteAndExtract() {
    if (!window.isSecureContext) {
      console.info('[LobbyLens Apple OCR] clipboard reading', { skipped: 'insecure context' });
      if (rawText.trim()) { void extractText(rawText); return; }
      setError('This HTTP link blocks automatic clipboard reading. Tap the text box and use Paste.');
      textRef.current?.focus();
      return;
    }
    const startedAt = performance.now();
    try {
      if (!navigator.clipboard?.readText) throw new Error('Clipboard reading is unavailable.');
      const text = await navigator.clipboard.readText();
      logDuration('clipboard reading', startedAt, { success: true });
      if (text.trim()) { void extractText(text); return; }
      if (rawText.trim()) { void extractText(rawText); return; }
      setError('The clipboard has no text. Check the shortcut’s Copy to Clipboard action, or paste the recognized text below.');
      textRef.current?.focus();
    } catch (cause) {
      logDuration('clipboard reading', startedAt, { success: false, reason: cause instanceof Error ? cause.name : 'unknown' });
      if (rawText.trim()) { void extractText(rawText); return; }
      setError('Safari blocked the clipboard read. Tap the text box and choose Paste, then Extract typed text. For automatic scans, update the shortcut return link below.');
      textRef.current?.focus();
    }
  }

  function reset() {
    scanGeneration.current++;
    const empty: Snapshot = { stage: 'source', rawText: '', original: null, registered: null };
    snapshotRef.current = empty;
    persistSnapshot(empty);
    setStage('source'); setRawText(''); setOriginal(null); setDraft(undefined); setRegistered(null); setError(''); setMessage('');
  }
  async function saveParcels(parcels: Parcel[]) { await storage.saveParcels(parcels); setData(current => current ? { ...current, parcels } : current); }

  return <div className="apple-shell">
    <header className="apple-topbar"><strong>{APP_NAME}</strong><span>Apple OCR</span><a href={import.meta.env.BASE_URL}>Main app</a></header>
    <main className="content apple-content">
      {error && stage !== 'source' && <div className="alert danger" role="alert">{error}</div>}
      {message && <div className="alert success" role="status">{message}</div>}
      <div className="page-head"><div><div className="eyebrow">Parcel intake</div><h1>Apple OCR parcel scan</h1><p>Receive label text from the Scan Parcel shortcut, then confirm the extracted details.</p></div>{stage !== 'source' && <button className="button" onClick={reset}>Cancel</button>}</div>
      <div className="scan-steps"><span className={stage === 'source' ? 'current' : ''}>1 · Receive text</span><b>›</b><span className={stage === 'results' ? 'current' : ''}>2 · Review details</span><b>›</b><span className={stage === 'done' ? 'current' : ''}>3 · Registered</span></div>
      {stage === 'source' && <div className="card apple-ocr-entry"><div className="card-header"><h2 className="m-0">Text from Apple OCR</h2><span className="badge blue">SHORTCUTS</span></div><div className="card-body stack">
        <p className="muted small" style={{ margin: 0 }}>When the shortcut includes recognized text in its return link, extraction starts as soon as this page opens. If your shortcut only copies text, use Paste &amp; Extract.</p>
        {!window.isSecureContext && <div className="alert warning" style={{ margin: 0 }}>This HTTP address cannot read the clipboard automatically. Tap the text box and use Paste, or open the app over HTTPS.</div>}
        <button className="button primary apple-ocr-paste" type="button" onClick={pasteAndExtract}>Paste &amp; Extract</button>
        {error && <div className="alert danger" role="alert" style={{ margin: 0 }}>{error}</div>}
        <div className="callout apple-ocr-handoff"><strong>Set up automatic return once in Scan Parcel</strong><ol><li>After Apple’s text recognition, add <strong>URL Encode</strong> using the <strong>Recognized Text</strong> result.</li><li>In a <strong>Text</strong> action, enter the prefix below and insert the <strong>URL Encoded Text</strong> variable immediately after the equals sign.</li><li>Pass that Text result to <strong>Open URLs</strong>. The page will extract it without a paste tap.</li></ol><code className="apple-ocr-url">{automaticReturnPrefix}</code></div>
        <div className="field"><label htmlFor="apple-ocr-text">Paste OCR text manually if clipboard access is unavailable</label><textarea id="apple-ocr-text" ref={textRef} className="input apple-ocr-textarea" value={rawText} onChange={event => setRawText(event.target.value)} onPaste={event => { const pasted = event.clipboardData?.getData('text/plain') || ''; if (pasted.trim()) { event.preventDefault(); void extractText(pasted); } }} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Paste the label text here, with one line per printed line"/></div>
        <div className="actions"><button className="button" type="button" onClick={() => void extractText(rawText)}>Extract typed text</button><a className="button ghost" href={APPLE_SHORTCUT_URL}>Launch Scan Parcel shortcut</a></div>
        <p className="small muted" style={{ margin: 0 }}>The label text stays in the URL fragment and is removed from the address bar after arrival. Shortcut return page: <code className="apple-ocr-url">{returnUrl}</code></p>
      </div></div>}
      {stage === 'results' && original && <div className="two-col"><div className="stack"><div className="card"><div className="card-header"><h2 className="m-0">Apple OCR text</h2></div><div className="card-body"><p className="small muted">Raw text from Apple Shortcuts. No image, confidence score or text regions were supplied.</p><pre className="apple-ocr-raw">{rawText}</pre></div></div></div>
        {data ? <ParcelConfirmation key={scanKey} data={data} original={original} initialDraft={draft} onDraftChange={setDraft} source="apple-shortcuts" saveParcels={saveParcels} onRegistered={parcel => { setRegistered(parcel); setStage('done'); }} notify={setMessage} onCancel={reset} actions={<button className="button" onClick={() => setStage('source')}>Edit OCR text</button>}/> : <div className="card p-8">Opening local workspace…</div>}
      </div>}
      {stage === 'done' && <div className="card" style={{ maxWidth: 650 }}><div className="card-body stack" style={{ padding: 30 }}><span className="badge green" style={{ width: 'fit-content' }}><span aria-hidden="true">✓</span> REGISTERED</span><h1 style={{ margin: 0 }}>Parcel registered</h1><p className="muted small" style={{ margin: 0 }}>Resident notification simulated. No email or SMS was sent.</p><div className="callout">{registered?.recipientName} · Unit {registered?.unit} · {registered?.courier}</div><button className="button primary" onClick={() => { reset(); window.location.href = APPLE_SHORTCUT_URL; }}>Scan Next Parcel</button></div></div>}
    </main>
  </div>;
}
