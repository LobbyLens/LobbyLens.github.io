import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { adjustCrop, visibleImageCrop, type Crop, type CropHandle } from '../services/imageProcessing';

const handles: Exclude<CropHandle, 'move'>[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const names: Record<CropHandle, string> = {
  move: 'Move crop area', n: 'Top edge', ne: 'Top right corner', e: 'Right edge',
  se: 'Bottom right corner', s: 'Bottom edge', sw: 'Bottom left corner', w: 'Left edge', nw: 'Top left corner'
};

export function CropEditor({ src, crop, onChange, onViewportChange, sourceDimensions, onImageLoad }: {
  src: string;
  crop: Crop;
  onChange: (crop: Crop) => void;
  onViewportChange: (crop: Crop) => void;
  sourceDimensions: { width: number; height: number } | null;
  onImageLoad: (dimensions: { width: number; height: number }) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ handle: CropHandle | 'pan'; x: number; y: number; crop: Crop; scrollLeft: number; scrollTop: number } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; zoom: number; imageX: number; imageY: number } | null>(null);
  const zoomFocusRef = useRef<{ imageX: number; imageY: number; viewportX: number; viewportY: number } | null>(null);
  const ratio = sourceDimensions ? sourceDimensions.width / sourceDimensions.height : 1.4;
  const maxWidth = Math.min(720, 460 * ratio);
  const left = crop.x * 100, right = (crop.x + crop.width) * 100;
  const top = crop.y * 100, bottom = (crop.y + crop.height) * 100;
  const positions: Record<Exclude<CropHandle, 'move'>, [number, number]> = {
    nw: [left, top], n: [(left + right) / 2, top], ne: [right, top],
    e: [right, (top + bottom) / 2], se: [right, bottom], s: [(left + right) / 2, bottom],
    sw: [left, bottom], w: [left, (top + bottom) / 2]
  };
  function measureVisibleArea() {
    const viewport = viewportRef.current, image = imageRef.current;
    if (zoom <= 1) { onViewportChange({ x: 0, y: 0, width: 1, height: 1 }); return; }
    if (viewport && image && image.naturalWidth) onViewportChange(visibleImageCrop(image.getBoundingClientRect(), viewport.getBoundingClientRect()));
  }
  useLayoutEffect(() => {
    const viewport = viewportRef.current, stage = stageRef.current;
    if (!viewport || !stage) return;
    const focus = zoomFocusRef.current;
    if (focus) {
      viewport.scrollLeft = focus.imageX * stage.clientWidth - focus.viewportX;
      viewport.scrollTop = focus.imageY * stage.clientHeight - focus.viewportY;
    } else {
      const left = crop.x * stage.clientWidth, top = crop.y * stage.clientHeight;
      const width = crop.width * stage.clientWidth, height = crop.height * stage.clientHeight;
      viewport.scrollLeft = width > viewport.clientWidth ? left - 12 : left + width / 2 - viewport.clientWidth / 2;
      viewport.scrollTop = height > viewport.clientHeight ? top - 12 : top + height / 2 - viewport.clientHeight / 2;
    }
    measureVisibleArea();
  }, [zoom, sourceDimensions]);
  useEffect(() => {
    window.addEventListener('resize', measureVisibleArea);
    return () => window.removeEventListener('resize', measureVisibleArea);
  });

  function changeZoom(value: number) { zoomFocusRef.current = null; setZoom(Math.min(4, Math.max(1, value))); }

  function startPinch() {
    const points = [...pointersRef.current.values()];
    const image = imageRef.current;
    if (points.length < 2 || !image) return;
    const [a, b] = points;
    const bounds = image.getBoundingClientRect();
    const centerX = (a.x + b.x) / 2, centerY = (a.y + b.y) / 2;
    pinchRef.current = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom,
      imageX: Math.min(1, Math.max(0, (centerX - bounds.left) / bounds.width)),
      imageY: Math.min(1, Math.max(0, (centerY - bounds.top) / bounds.height)) };
    dragRef.current = null;
  }

  function begin(e: PointerEvent, handle: CropHandle | 'pan') {
    const stage = stageRef.current, viewport = viewportRef.current;
    if (!stage || !viewport) return;
    e.preventDefault(); e.stopPropagation();
    stage.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointersRef.current.size >= 2) { startPinch(); return; }
    }
    dragRef.current = { handle, x: e.clientX, y: e.clientY, crop, scrollLeft: viewport.scrollLeft, scrollTop: viewport.scrollTop };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const stage = stageRef.current, drag = dragRef.current;
    if (!stage) return;
    if (e.pointerType === 'touch' && pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pinch = pinchRef.current;
    if (pinch && pointersRef.current.size >= 2) {
      const viewport = viewportRef.current, points = [...pointersRef.current.values()];
      if (!viewport) return;
      const [a, b] = points;
      const bounds = viewport.getBoundingClientRect();
      zoomFocusRef.current = { imageX: pinch.imageX, imageY: pinch.imageY,
        viewportX: (a.x + b.x) / 2 - bounds.left, viewportY: (a.y + b.y) / 2 - bounds.top };
      const nextZoom = Math.min(4, Math.max(1, pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinch.distance));
      if (Math.abs(nextZoom - zoom) > .005) setZoom(nextZoom);
      else {
        viewport.scrollLeft = pinch.imageX * stage.clientWidth - zoomFocusRef.current.viewportX;
        viewport.scrollTop = pinch.imageY * stage.clientHeight - zoomFocusRef.current.viewportY;
        measureVisibleArea();
      }
      return;
    }
    if (!drag) return;
    if (drag.handle === 'pan') {
      const viewport = viewportRef.current;
      if (viewport) { viewport.scrollLeft = drag.scrollLeft - (e.clientX - drag.x); viewport.scrollTop = drag.scrollTop - (e.clientY - drag.y); measureVisibleArea(); }
      return;
    }
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    onChange(adjustCrop(drag.crop, drag.handle, (e.clientX - drag.x) / bounds.width, (e.clientY - drag.y) / bounds.height));
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    dragRef.current = null;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (stageRef.current?.hasPointerCapture(e.pointerId)) stageRef.current.releasePointerCapture(e.pointerId);
  }
  function nudge(e: KeyboardEvent, handle: CropHandle) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!delta[e.key]) return;
    e.preventDefault();
    onChange(adjustCrop(crop, handle, ...delta[e.key]));
  }
  return <div className="crop-editor">
    <div className="crop-tools"><button className="button small" type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => changeZoom(zoom - .5)}>−</button>
      <label htmlFor="crop-zoom">Zoom</label><input id="crop-zoom" aria-label="Crop image zoom" type="range" min="1" max="4" step="0.25" value={zoom} onChange={e => changeZoom(Number(e.target.value))}/>
      <strong>{zoom.toFixed(1)}×</strong><button className="button small" type="button" aria-label="Zoom in" disabled={zoom >= 4} onClick={() => changeZoom(zoom + .5)}>+</button></div>
    <div className="crop-viewport" ref={viewportRef} onScroll={measureVisibleArea} onPointerDown={e => { if (e.target === e.currentTarget) begin(e, 'pan'); }}>
      <div className="crop-stage" ref={stageRef} style={{ width: `${zoom * 100}%`, maxWidth: maxWidth * zoom }} onPointerDown={e => { if (e.target === e.currentTarget) begin(e, zoom > 1 ? 'pan' : 'move'); }} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <img ref={imageRef} className="crop-image" alt="Selected shipping label" src={src} draggable={false} onLoad={e => onImageLoad({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}/>
        <div className="crop-selection" role="button" tabIndex={0} aria-label={zoom > 1 ? 'Pan zoomed image' : 'Move crop area'} onPointerDown={e => begin(e, zoom > 1 ? 'pan' : 'move')} onKeyDown={e => nudge(e, 'move')}
          style={{ left: `${left}%`, top: `${top}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }}/>
        {handles.map(handle => <button key={handle} type="button" className={`crop-handle crop-handle-${handle}`} aria-label={`Adjust ${names[handle]}`}
          style={{ left: `${positions[handle][0]}%`, top: `${positions[handle][1]}%` }} onPointerDown={e => begin(e, handle)} onKeyDown={e => nudge(e, handle)}/>)}
      </div>
    </div>
    <p className="small muted" style={{ margin: 0 }}>{zoom > 1 ? 'Pinch or use Zoom, then drag to pan. Only the visible part of the selected image goes to OCR.' : 'Pinch or use Zoom to enlarge the image. The visible selected area goes to OCR.'}</p>
  </div>;
}
