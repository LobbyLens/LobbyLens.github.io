// Temporarily disabled: retained browser Tesseract scan flow for a later restore.
// No active page imports this module during the Apple OCR pilot.
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronRight, ImagePlus, RotateCw, ScanLine, Upload, X } from 'lucide-react';
import { APPLE_OCR_PATH, APPLE_SHORTCUT_URL } from '../config/appleShortcut';
import type { AppData } from '../App';
import type { ExtractedLabelFields, OCRResult, Parcel } from '../types';
import { ParcelConfirmation } from '../components/ParcelConfirmation';
import { CropEditor } from '../components/CropEditor';
import { sampleLabels, renderSample } from '../data/sampleLabels';
import { adjustCrop, intersectCrops, preprocessImage, resizedDimensions, type Crop } from '../services/imageProcessing';
import { ocrEngine } from '../services/ocr';
import { analyzeLabelText } from '../services/labelAnalysis';

type Stage = 'source' | 'review' | 'processing' | 'results' | 'done';
const blank = (): ExtractedLabelFields => ({ recipientName: '', unit: '', street: '', city: '', province: '', postalCode: '', courier: 'Unknown courier', trackingNumber: '', warnings: [] });
export function ScanPage({ data, update, notify }: { data: AppData; update: <K extends keyof AppData>(key: K, value: AppData[K]) => Promise<void>; notify: (message: string) => void }) {
  const [stage, setStage] = useState<Stage>('source'); const fileRef = useRef<Blob | null>(null); const previewUrl = useRef(''); const [preview, setPreview] = useState('');
  const processedUrl = useRef(''); const [processedPreview, setProcessedPreview] = useState('');
  const [rotation, setRotation] = useState(0); const [crop, setCrop] = useState<Crop>({ x: 0, y: 0, width: 1, height: 1 });
  const [viewportCrop, setViewportCrop] = useState<Crop>({ x: 0, y: 0, width: 1, height: 1 });
  const [scanMaxDimension, setScanMaxDimension] = useState(data.settings.image.maxDimension); const [sourceDimensions, setSourceDimensions] = useState<{ width: number; height: number } | null>(null);
  const [progress, setProgress] = useState({ status: '', value: 0 }); const [error, setError] = useState('');
  const [ocr, setOcr] = useState<OCRResult | null>(null); const [reviewFields, setReviewFields] = useState<ExtractedLabelFields | null>(null);
  const [registered, setRegistered] = useState<Parcel | null>(null); const [live, setLive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null); const streamRef = useRef<MediaStream | null>(null);
  function stopCamera() { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; setLive(false); }
  useEffect(() => () => { streamRef.current?.getTracks().forEach(t => t.stop()); if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); if (processedUrl.current) URL.revokeObjectURL(processedUrl.current); void ocrEngine.reset(); }, []);
  function clearProcessed() { if (processedUrl.current) URL.revokeObjectURL(processedUrl.current); processedUrl.current = ''; setProcessedPreview(''); }
  function chooseFile(blob: Blob) { stopCamera(); if (!blob.type.startsWith('image/')) { setError('Select a supported image file.'); return; } if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); clearProcessed(); fileRef.current = blob; previewUrl.current = URL.createObjectURL(blob); setPreview(previewUrl.current); setSourceDimensions(null); setScanMaxDimension(data.settings.image.maxDimension); setRotation(0); setCrop({ x: 0, y: 0, width: 1, height: 1 }); setViewportCrop({ x: 0, y: 0, width: 1, height: 1 }); setError(''); setStage('review'); }
  async function startCamera() {
    try { if (!navigator.mediaDevices?.getUserMedia) throw new Error('Live camera is unavailable here. Use Capture photo or upload.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); streamRef.current = stream; setLive(true); setError('');
      requestAnimationFrame(() => { if (videoRef.current) videoRef.current.srcObject = stream; });
    } catch (e) { setError(e instanceof Error ? e.message : 'Camera permission was denied. Use file upload instead.'); }
  }
  function capture() { const video = videoRef.current; if (!video || !video.videoWidth) { setError('Camera is still starting. Try again.'); return; }
    const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext('2d')!.drawImage(video, 0, 0);
    canvas.toBlob(blob => { canvas.width = 0; canvas.height = 0; if (blob) chooseFile(blob); else setError('Could not capture this frame.'); }, 'image/jpeg', .9);
  }
  async function runOCR(highResolution = false) {
    if (!fileRef.current) return;
    const scanCrop = intersectCrops(crop, viewportCrop);
    if (scanCrop.width <= 0 || scanCrop.height <= 0) { setError('The selected crop is outside the visible image. Pan back or reset the crop.'); return; }
    setStage('processing'); setError(''); setProgress({ status: 'Preparing image', value: .05 });
    try {
      const selectedMax = Math.min(3000, Math.max(600, scanMaxDimension || data.settings.image.maxDimension));
      const image = await preprocessImage(fileRef.current, { ...data.settings.image, maxDimension: highResolution ? Math.max(2000, selectedMax) : selectedMax }, rotation, scanCrop);
      clearProcessed(); processedUrl.current = URL.createObjectURL(image.blob); setProcessedPreview(processedUrl.current);
      const result = await ocrEngine.recognize(image.blob, data.settings.ocrLanguage, (status, value) => setProgress({ status, value }));
      const { fields: extracted } = analyzeLabelText(result.text, data.settings, data.couriers, data.residents, result.regions);
      setOcr(result); setReviewFields(extracted); setStage('results');
    } catch (e) { setError(e instanceof Error ? e.message : 'OCR failed. Try again or enter details manually.'); setStage('review'); }
  }
  function manualEntry() { clearProcessed(); setOcr(null); setReviewFields(blank()); setStage('results'); }
  async function cancelOCR() { await ocrEngine.reset(); setStage('review'); setError('OCR cancelled.'); }
  function reset() { stopCamera(); if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); clearProcessed(); previewUrl.current = ''; fileRef.current = null; setPreview(''); setSourceDimensions(null); setScanMaxDimension(data.settings.image.maxDimension); setCrop({ x: 0, y: 0, width: 1, height: 1 }); setViewportCrop({ x: 0, y: 0, width: 1, height: 1 }); setStage('source'); setOcr(null); setReviewFields(null); setRegistered(null); setError(''); }
  const cropPct = { left: Math.round(crop.x * 100), top: Math.round(crop.y * 100), right: Math.round((1 - crop.x - crop.width) * 100), bottom: Math.round((1 - crop.y - crop.height) * 100) };
  function cropEdge(key: 'left' | 'top' | 'right' | 'bottom', value: number) {
    const target = Math.max(0, Math.min(90, value)) / 100;
    setCrop(current => {
      if (key === 'left') return adjustCrop(current, 'w', target - current.x, 0);
      if (key === 'right') return adjustCrop(current, 'e', (1 - target) - (current.x + current.width), 0);
      if (key === 'top') return adjustCrop(current, 'n', 0, target - current.y);
      return adjustCrop(current, 's', 0, (1 - target) - (current.y + current.height));
    });
  }
  const effectiveCrop = intersectCrops(crop, viewportCrop);
  const croppedWidth = Math.round((sourceDimensions?.width || 0) * effectiveCrop.width);
  const croppedHeight = Math.round((sourceDimensions?.height || 0) * effectiveCrop.height);
  const resized = resizedDimensions(croppedWidth, croppedHeight, Math.min(3000, Math.max(600, scanMaxDimension || data.settings.image.maxDimension)));
  const estimatedDimensions = rotation % 180 === 0 ? resized : { width: resized.height, height: resized.width };
  return <><div className="page-head"><div><div className="eyebrow">Parcel intake</div><h1>Scan a parcel</h1><p>Capture a label, review the details, then confirm registration.</p></div>{stage !== 'source' && <button className="button" onClick={reset}><X size={15}/> Cancel</button>}</div>
    <div className="scan-steps"><span className={stage === 'source' || stage === 'review' ? 'current' : ''}>1 · Capture label</span><b>›</b><span className={stage === 'processing' || stage === 'results' ? 'current' : ''}>2 · Review details</span><b>›</b><span className={stage === 'done' ? 'current' : ''}>3 · Registered</span></div>
    {error && <div className="alert danger" role="alert">{error}</div>}
    {stage === 'source' && <div className="card apple-ocr-option"><div className="card-body stack"><div><h2 className="m-0">Apple OCR on iPhone</h2><p className="small muted">Use the Scan Parcel shortcut to photograph a label with Apple's text recognition. When its return link includes the recognized text, LobbyLens extracts it automatically for confirmation.</p></div><div className="actions"><a className="button primary" href={APPLE_SHORTCUT_URL}>Scan with Apple OCR</a><a className="button" href={APPLE_OCR_PATH}>I already have OCR text</a></div></div></div>}
    {stage === 'source' && <div className="two-col"><div className="card"><div className="card-header"><h2 className="m-0">Capture or upload</h2><Camera size={18} className="muted"/></div><div className="card-body stack"><div className="upload-zone"><ImagePlus size={32} strokeWidth={1.5}/><strong>Start with a shipping label</strong><small>JPG, PNG or a camera photo. Processing happens on this device.</small><div className="actions"><label className="button primary"><Camera size={15}/> Capture photo<input hidden type="file" accept="image/*" capture="environment" onChange={e => e.target.files?.[0] && chooseFile(e.target.files[0])}/></label><label className="button"><Upload size={15}/> Upload image<input hidden type="file" accept="image/*" onChange={e => e.target.files?.[0] && chooseFile(e.target.files[0])}/></label></div></div><button className="button" onClick={startCamera}><ScanLine size={16}/> Open live camera</button><button className="button ghost" onClick={manualEntry}>Enter parcel manually</button></div></div><div className="card"><div className="card-header"><h2 className="m-0">Synthetic samples</h2><span className="badge blue">TEST LABELS</span></div><div className="card-body"><p className="small muted">These generated images exercise the real OCR engine. They are not official courier labels.</p><div className="stack" style={{ gap: 6 }}>{sampleLabels.map(s => <button key={s.id} className="button" style={{ justifyContent: 'space-between', width: '100%' }} onClick={async () => chooseFile(await renderSample(s))}><span>{s.title}</span><ChevronRight size={15}/></button>)}</div></div></div></div>}
    {stage === 'source' && live && <div className="card" style={{ maxWidth: 650, marginTop: 20 }}><div className="card-header"><h2 className="m-0">Live camera</h2><button className="button small" onClick={stopCamera}>Close</button></div><div className="card-body"><div className="image-frame"><video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', borderRadius: 8 }}/><div style={{ position: 'absolute', inset: '15% 8%', border: '2px solid #ffffffdd', borderRadius: 8, pointerEvents: 'none' }}/></div><button className="button primary" onClick={capture} style={{ marginTop: 12, width: '100%' }}><Camera size={15}/> Capture frame</button></div></div>}
    {stage === 'review' && <div className="two-col"><div className="card"><div className="card-header"><h2 className="m-0">Label preview</h2><span className="badge">IMAGE SELECTED</span></div><div className="card-body"><CropEditor src={preview} crop={crop} onChange={setCrop} onViewportChange={setViewportCrop} sourceDimensions={sourceDimensions} onImageLoad={setSourceDimensions}/><p className="small muted" style={{ marginTop: 12 }}>Drag the crop handles around the label. At zoom, OCR reads only the highlighted area visible in the window; rotation happens afterward.</p></div></div><div className="card"><div className="card-header"><h2 className="m-0">Prepare image</h2></div><div className="card-body stack"><div className="field-grid"><div className="field"><label htmlFor="crop-left">Left crop %</label><input id="crop-left" className="input" type="number" min="0" max="90" value={cropPct.left} onChange={e => cropEdge('left', +e.target.value)}/></div><div className="field"><label htmlFor="crop-right">Right crop %</label><input id="crop-right" className="input" type="number" min="0" max="90" value={cropPct.right} onChange={e => cropEdge('right', +e.target.value)}/></div><div className="field"><label htmlFor="crop-top">Top crop %</label><input id="crop-top" className="input" type="number" min="0" max="90" value={cropPct.top} onChange={e => cropEdge('top', +e.target.value)}/></div><div className="field"><label htmlFor="crop-bottom">Bottom crop %</label><input id="crop-bottom" className="input" type="number" min="0" max="90" value={cropPct.bottom} onChange={e => cropEdge('bottom', +e.target.value)}/></div></div><button className="button" onClick={() => setCrop({ x: 0, y: 0, width: 1, height: 1 })}>Reset crop</button><button className="button" onClick={() => setRotation(r => (r + 90) % 360)}><RotateCw size={15}/> Rotate 90°</button><ResizeControl value={scanMaxDimension} onChange={setScanMaxDimension} source={sourceDimensions} estimated={estimatedDimensions} defaultValue={data.settings.image.maxDimension}/><div className="divider"/><button className="button primary" disabled={effectiveCrop.width <= 0 || effectiveCrop.height <= 0} onClick={() => runOCR()}><ScanLine size={16}/> Process label with OCR</button><button className="button ghost" onClick={manualEntry}>Skip OCR and enter manually</button></div></div></div>}
    {stage === 'processing' && <div className="card" style={{ maxWidth: 620 }}><div className="card-body stack"><div><div className="eyebrow">Reading locally</div><h2>Processing shipping label</h2><p className="small muted">First use may download and cache the English OCR model.</p></div><div className="progress-track"><div style={{ width: `${Math.round(progress.value * 100)}%` }}/></div><div className="small muted">{progress.status} · {Math.round(progress.value * 100)}%</div><button className="button" onClick={cancelOCR}>Cancel OCR</button></div></div>}
    {stage === 'results' && reviewFields && <div className="two-col">
      <div className="stack">
        <div className="card"><div className="card-header"><h2 className="m-0">Captured label</h2>{ocr && <span className="badge blue">OCR {Math.round(ocr.confidence)}%</span>}</div>
          <div className="card-body">{processedPreview ? <><img className="image-preview" alt="Image sent to OCR" src={processedPreview}/><p className="small muted" style={{ margin: '9px 0 0' }}>Image used for OCR after crop, rotation and resize.</p></> : preview ? <img className="image-preview" alt="Selected shipping label" src={preview}/> : <div className="empty">Manual entry</div>}
            {ocr && <div className="detail-list" style={{ marginTop: 17 }}><div className="detail-row"><span>Processing</span><strong>{(ocr.processingMs / 1000).toFixed(2)} s</strong></div><div className="detail-row"><span>Engine initialization</span><strong>{(ocr.initializationMs / 1000).toFixed(2)} s</strong></div></div>}
          </div>
        </div>
        {ocr && <div className="card"><div className="card-body"><details><summary>Raw OCR text and technical details</summary><pre>{ocr.text || '(no text recognized)'}</pre><p className="small muted">{ocr.regions.length} text regions detected.</p></details></div></div>}
      </div>
      <ParcelConfirmation data={data} original={reviewFields} source={ocr ? 'browser-tesseract' : 'manual'} ocrProcessingMs={ocr?.processingMs} image={fileRef.current}
        saveParcels={parcels => update('parcels', parcels)} onRegistered={parcel => { if (!data.settings.retainImages) { fileRef.current = null; if (previewUrl.current) URL.revokeObjectURL(previewUrl.current); previewUrl.current = ''; setPreview(''); } setRegistered(parcel); setStage('done'); }} notify={notify} onCancel={reset}
        actions={<><button className="button" onClick={() => runOCR()}>Retry OCR</button><button className="button" onClick={() => runOCR(true)}>Retry at higher resolution</button><button className="button" onClick={() => setStage('review')}>Retake / change image</button></>}/>
    </div>}
    {stage === 'done' && <div className="card" style={{ maxWidth: 650 }}><div className="card-body stack" style={{ padding: 30 }}><span className="badge green" style={{ width: 'fit-content' }}><Check size={13}/> REGISTERED</span><h1 style={{ margin: 0 }}>Parcel registered</h1><p className="muted small" style={{ margin: 0 }}>Resident notification simulated. No email or SMS was sent.</p><div className="callout">{registered?.recipientName} · Unit {registered?.unit} · {registered?.courier}</div><button className="button primary" onClick={reset}><Camera size={16}/> Scan Next Parcel</button></div></div>}
  </>;
}
function ResizeControl({ value, onChange, source, estimated, defaultValue }: { value: number; onChange: (value: number) => void; source: { width: number; height: number } | null; estimated: { width: number; height: number }; defaultValue: number }) {
  return <div className="stack" style={{ gap: 10 }}><div className="field"><label htmlFor="scan-max-dimension">Resize for OCR · longest edge (px)</label><input id="scan-max-dimension" className="input" type="number" inputMode="numeric" min="600" max="3000" step="100" value={value || ''} onChange={e => onChange(Number(e.target.value))} onBlur={() => onChange(Math.min(3000, Math.max(600, value || defaultValue)))}/></div><div className="actions">{[800, 1280, 2000, 3000].map(size => <button key={size} className={`button small ${value === size ? 'primary' : ''}`} type="button" onClick={() => onChange(size)}>{size} px</button>)}</div><p className="small muted" style={{ margin: 0 }}>{source ? `Original ${source.width} × ${source.height} px → OCR ${estimated.width} × ${estimated.height} px.` : 'Reading original dimensions…'} Smaller images are not enlarged.</p></div>;
}
