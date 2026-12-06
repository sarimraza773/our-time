import { useEffect, useId, useRef, type ReactNode } from 'react';

export function RelationshipDialog({ title, description, wide, busy, children, onClose }: {
  title: string; description?: string; wide?: boolean; busy?: boolean; children: ReactNode; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const panel = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    if (typeof panel.showModal === 'function') panel.showModal();
    else panel.setAttribute('open', '');
    panel.querySelector('button')?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      if (panel.open && typeof panel.close === 'function') panel.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return <dialog ref={dialog} className={`relationship-dialog${wide ? ' relationship-wide' : ''}`} aria-labelledby={titleId}
    aria-describedby={description ? descriptionId : undefined} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <header className="relationship-dialog-header">
      <div><h2 id={titleId}>{title}</h2>{description && <p id={descriptionId}>{description}</p>}</div>
      <button type="button" className="relationship-button close-feature" aria-label={`Close ${title}`} disabled={busy} onClick={onClose}>×</button>
    </header>
    {children}
  </dialog>;
}

export function ResourceStatus({ error, loading, refresh }: { error: string; loading: boolean; refresh: () => void }) {
  if (error) return <div className="relationship-error"><p role="alert">{error}</p><button type="button" className="relationship-button" onClick={refresh}>Retry</button></div>;
  if (loading) return <p role="status">Opening…</p>;
  return null;
}

export function PageControls({ page, more, onChange }: { page: number; more: boolean; onChange: (page: number) => void }) {
  if (!page && !more) return null;
  return <nav className="relationship-actions" aria-label="Pages">
    <button className="relationship-button" disabled={!page} onClick={() => onChange(page - 1)}>Previous</button>
    <span>Page {page + 1}</span>
    <button className="relationship-button" disabled={!more} onClick={() => onChange(page + 1)}>Next</button>
  </nav>;
}

