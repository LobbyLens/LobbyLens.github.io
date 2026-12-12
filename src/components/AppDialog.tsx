import { useEffect, useId, useRef, type ReactNode } from 'react';

export function AppDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return <dialog ref={dialogRef} className="app-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="card app-dialog-card">
      <div className="card-header"><h2 className="m-0" id={titleId}>{title}</h2><button className="button small" type="button" onClick={onClose}>Close</button></div>
      <div className="card-body stack">{children}</div>
    </div>
  </dialog>;
}
