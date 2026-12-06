import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { RelationshipRepository } from '../data/relationshipRepository';
import { useRelationshipAction, useRelationshipData } from '../hooks/useRelationshipData';
import { prettyDate } from '../lib/period';
import { emblems, frames, stickers, type WallContent, type WallMemory } from '../lib/relationship';
import { PageControls, RelationshipDialog, ResourceStatus } from './RelationshipDialog';

export type BoothLink = { id: string; title: string; day: string; frame: WallContent['frame'] };

export function MemoryPhotos({ repository, memory, large = false }: { repository: RelationshipRepository; memory: WallMemory; large?: boolean }) {
  const [state, setState] = useState<{ urls?: string[]; error?: string }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    let urls: string[] = [];
    setState({});
    void repository.wallPhotos(memory, !large, abort.signal).then(blobs => {
      if (!abort.signal.aborted) {
        urls = blobs.map(blob => URL.createObjectURL(blob));
        setState({ urls });
      }
    }).catch(() => { if (!abort.signal.aborted) setState({ error: 'A photo is unavailable.' }); });
    return () => { abort.abort(); urls.forEach(url => URL.revokeObjectURL(url)); };
  }, [repository, memory, large, attempt]);
  if (state.error) return <div className="wall-photo-status"><p>{state.error}</p><button className="relationship-button" onClick={() => setAttempt(n => n + 1)}>Retry photo</button></div>;
  if (!state.urls?.length) return <p className="wall-photo-status">{state.urls ? 'Waiting for a photo' : 'Opening photo…'}</p>;
  return <div className={large ? 'wall-gallery' : 'wall-cover'}>{state.urls.map((url, i) =>
    <img key={url} src={url} alt={`${memory.title} · photo ${i + 1}`} />)}</div>;
}

export function MemoryWall({ repository, user, today, booth, featured, onClose }: {
  repository: RelationshipRepository; user: string; today: string; booth?: BoothLink; featured?: WallMemory; onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const [view, setView] = useState<WallMemory | undefined>(featured);
  const [editor, setEditor] = useState<{ memory?: WallMemory; linked?: BoothLink } | null>(booth ? { linked: booth } : null);
  const wall = useRelationshipData(useCallback(() => repository.wall(page), [repository, page]));
  const action = useRelationshipAction();
  const favorites = wall.data?.favorites;
  const cancelEditor = () => { setEditor(null); action.clearError(); };
  const toggleFavorite = (id: string) => action.run(async () => {
    await repository.favoriteMemory(id, !!wall.data?.favorites.has(id)); await wall.refresh();
  });
  const remove = (item: WallMemory) => {
    if (window.confirm(`Delete “${item.title}” from the Memory Wall?`)) void action.run(async () => {
      await repository.deleteMemory(item); setView(undefined); await wall.refresh();
    });
  };
  return <RelationshipDialog title="Our Memory Wall" description="Favorite moments in photographs and little notes." wide busy={action.busy} onClose={onClose}>
    {action.error && <p role="alert" className="relationship-error">{action.error}</p>}
    {editor ? <MemoryEditor key={editor.memory?.id ?? editor.linked?.id ?? 'new'} initial={editor.memory} linked={editor.linked} today={today}
      busy={action.busy} onCancel={cancelEditor} onSave={(content, id, keep, files) => action.run(async () => {
        await repository.saveMemory(content, { id, user, source: editor.linked?.id ?? editor.memory?.source_id ?? null, keep, files, original: editor.memory });
        setEditor(null); setView(undefined); setPage(0); await wall.refresh();
      })} />
      : view ? <article className="relationship-card memory-detail">
        <button className="relationship-button" onClick={() => setView(undefined)}>Back to wall</button>
        <h3>{view.title} <span aria-hidden="true">{emblems[view.sticker]}</span></h3>
        <p>{prettyDate(view.day)}{view.location && ` · ${view.location}`}</p>
        {view.caption && <p className="wall-caption">{view.caption}</p>}
        <MemoryPhotos key={view.id} repository={repository} memory={view} large />
        {view.description && <p className="relationship-written">{view.description}</p>}
        <div className="relationship-actions">
          {wall.data && <button className="relationship-button" disabled={action.busy} aria-pressed={favorites?.has(view.id)}
            onClick={() => void toggleFavorite(view.id)}>{favorites?.has(view.id) ? '♥ Favorited' : '♡ Favorite'}</button>}
          {view.author_id === user && <><button className="relationship-button" disabled={action.busy} onClick={() => { setEditor({ memory: view }); action.clearError(); }}>Edit memory</button>
            <button className="relationship-button danger" disabled={action.busy} onClick={() => remove(view)}>Delete memory</button></>}
        </div>
      </article> : <>
        <div className="relationship-actions"><button className="relationship-button primary" onClick={() => { setEditor({}); action.clearError(); }}>Add a memory</button>
          <button className="relationship-button" disabled={wall.loading} onClick={() => void wall.refresh()}>Refresh wall</button></div>
        <ResourceStatus {...wall} />
        {wall.data && <>
          {!wall.data.items.length && <p>{page ? 'This page is empty.' : 'Save a photo to start your Memory Wall.'}</p>}
          <ul className="wall-grid">{wall.data.items.map(item => <li key={item.id} className={`wall-polaroid wall-${item.frame}`}>
            <div className="wall-tape" aria-hidden="true" />
            <MemoryPhotos repository={repository} memory={item} />
            <button className="wall-open" onClick={() => { action.clearError(); setView(item); }}>
              <strong>{item.title}</strong><span aria-hidden="true">{emblems[item.sticker]}</span><small>{prettyDate(item.day)}</small>
            </button>
            {item.caption && <p className="wall-caption">{item.caption}</p>}
            <button className="relationship-button favorite-memory" disabled={action.busy} aria-pressed={favorites?.has(item.id)}
              aria-label={`Favorite ${item.title}`} onClick={() => void toggleFavorite(item.id)}>{favorites?.has(item.id) ? '♥' : '♡'}</button>
          </li>)}</ul>
          <PageControls page={page} more={wall.data.more} onChange={setPage} />
        </>}
      </>}
  </RelationshipDialog>;
}

function MemoryEditor({ initial, linked, today, busy, onSave, onCancel }: {
  initial?: WallMemory; linked?: BoothLink; today: string; busy: boolean; onCancel: () => void;
  onSave: (content: WallContent, id: string, keep: string[], files: File[]) => Promise<boolean>;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [draft, setDraft] = useState<WallContent>(() => ({
    title: initial?.title ?? linked?.title ?? '', day: initial?.day ?? linked?.day ?? today,
    location: initial?.location ?? '', caption: initial?.caption ?? '', description: initial?.description ?? '',
    frame: initial?.frame ?? linked?.frame ?? 'cream', sticker: initial?.sticker ?? '',
  }));
  const [files, setFiles] = useState<File[]>([]);
  const [keep, setKeep] = useState(initial?.media_paths ?? []);
  const [error, setError] = useState('');
  const change = (patch: Partial<WallContent>) => setDraft(current => ({ ...current, ...patch }));
  function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (!draft.title.trim()) { setError('Give this memory a title.'); return; }
    void onSave({ ...draft, title: draft.title.trim() }, id, keep, files);
  }
  return <form onSubmit={submit}><fieldset className="relationship-fields" disabled={busy}>
    <h3>{initial ? 'Edit your memory' : 'A new memory'}</h3>
    {(linked || initial?.source_id) && <p>This card uses photos from the Photobooth.</p>}
    <label className="relationship-field">Title<input autoFocus maxLength={100} required value={draft.title} onChange={event => change({ title: event.target.value })} /></label>
    <div className="relationship-pair">
      <label className="relationship-field">Memory date<input type="date" min="1900-01-01" max="2199-12-31" required value={draft.day} onChange={event => change({ day: event.target.value })} /></label>
      <label className="relationship-field">Location<input maxLength={120} value={draft.location} onChange={event => change({ location: event.target.value })} /></label>
    </div>
    <label className="relationship-field">Caption<input maxLength={180} value={draft.caption} onChange={event => change({ caption: event.target.value })} /></label>
    <label className="relationship-field">The story behind it<textarea rows={3} maxLength={2400} value={draft.description} onChange={event => change({ description: event.target.value })} /></label>
    <div className="relationship-pair">
      <label className="relationship-field">Frame<select value={draft.frame} onChange={event => change({ frame: event.target.value as WallContent['frame'] })}>
        {Object.entries(frames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="relationship-field">Sticker<select value={draft.sticker} onChange={event => change({ sticker: event.target.value as WallContent['sticker'] })}>
        {Object.entries(stickers).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    {initial && initial.media_paths.length > 0 && <fieldset className="relationship-choice"><legend>Keep existing uploads</legend>
      {initial.media_paths.map((path, i) => <label key={path}><input type="checkbox" checked={keep.includes(path)} onChange={event => {
        setKeep(initial.media_paths.filter(value => value === path ? event.target.checked : keep.includes(value)));
      }} />Photo {i + 1}</label>)}
    </fieldset>}
    <label className="relationship-field">Upload photos · up to six total<input type="file" accept="image/*" multiple onChange={event => setFiles([...event.target.files ?? []])} /></label>
    {error && <p className="relationship-error" role="alert">{error}</p>}
    <div className="relationship-actions"><button className="relationship-button primary">{busy ? 'Saving privately…' : 'Save memory'}</button>
      <button className="relationship-button" type="button" onClick={onCancel}>Cancel</button></div>
  </fieldset></form>;
}

