import { useCallback, useState, type FormEvent } from 'react';
import type { RelationshipRepository } from '../data/relationshipRepository';
import type { ProfileRow } from '../data/database';
import { useRelationshipAction, useRelationshipData } from '../hooks/useRelationshipData';
import { emblems, envelopes, stickers, type Letter, type LetterContent } from '../lib/relationship';
import { PageControls, RelationshipDialog, ResourceStatus } from './RelationshipDialog';

const folders = { inbox: 'Inbox', sent: 'Sent', favorites: 'Favorites' };
type Folder = keyof typeof folders;
const sentDate = (value: string) => new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export function LittleLetters({ repository, user, profiles, compose, onClose }: {
  repository: RelationshipRepository; user: string; profiles: ProfileRow[]; compose: boolean; onClose: () => void;
}) {
  const [folder, setFolder] = useState<Folder>('inbox');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Letter>();
  const [editor, setEditor] = useState<{ letter?: Letter } | null>(compose ? {} : null);
  const [notice, setNotice] = useState('');
  const letters = useRelationshipData(useCallback(() => repository.letters(user, folder, search.trim(), page), [repository, user, folder, search, page]));
  const action = useRelationshipAction();
  const recipients = profiles.filter(profile => profile.id !== user);
  const own = profiles.find(profile => profile.id === user);
  const name = (id: string) => profiles.find(profile => profile.id === id)?.display_name ?? 'Partner';
  const openLetter = (letter: Letter) => action.run(async () => {
    setNotice('');
    setOpen(letter.recipient_id === user && !letter.read_at ? await repository.openLetter(letter.id) : letter);
    if (!letter.read_at && letter.recipient_id === user) await letters.refresh();
  });
  const cancelEditor = () => { setEditor(null); action.clearError(); };
  return <RelationshipDialog title="Our Little Letters ♡" wide busy={action.busy} onClose={onClose}>
    {notice && <p role="status">{notice}</p>}
    {action.error && <p role="alert" className="relationship-error">{action.error}</p>}
    {editor ? <LetterEditor key={editor.letter?.id ?? 'new'} initial={editor.letter} recipients={recipients} navy={own?.person_key === 'sarim'}
      busy={action.busy} onCancel={cancelEditor} onSave={(content, id, to) => action.run(async () => {
        await repository.saveLetter(content, id, to, !!editor.letter);
        setEditor(null); setOpen(undefined); setFolder('sent'); setPage(0); setSearch('');
        setNotice(editor.letter ? 'Letter updated.' : 'Your Little Letter is on its way.'); await letters.refresh();
      })} />
      : open ? <article className={`relationship-card opened-letter envelope-${open.envelope}`}>
        <button className="relationship-button" onClick={() => setOpen(undefined)}>Back to letters</button>
        <div className="letter-paper"><span className="letter-seal" aria-hidden="true">{emblems[open.seal]}</span>
          <h3>{open.title} {emblems[open.sticker]}</h3>
          <p className="relationship-muted">From {name(open.sender_id)} to {name(open.recipient_id)} · {sentDate(open.sent_at)}</p>
          <p className="relationship-written">{open.body}</p>
        </div>
        <div className="relationship-actions">
          {letters.data && <button className="relationship-button" disabled={action.busy} aria-pressed={letters.data.favorites.has(open.id)}
            onClick={() => void action.run(async () => {
              await repository.favoriteLetter(open.id, !!letters.data?.favorites.has(open.id)); await letters.refresh();
            })}>{letters.data.favorites.has(open.id) ? '♥ Favorited' : '♡ Favorite'}</button>}
          {open.sender_id === user && !open.read_at && <>
            <button className="relationship-button" disabled={action.busy} onClick={() => setEditor({ letter: open })}>Edit unopened letter</button>
            <button className="relationship-button danger" disabled={action.busy} onClick={() => {
              if (window.confirm('Delete this unopened letter?')) void action.run(async () => {
                await repository.deleteLetter(open.id); setOpen(undefined); await letters.refresh();
              });
            }}>Delete unopened letter</button>
          </>}
        </div>
      </article> : <>
        <div className="relationship-actions"><button className="relationship-button primary" disabled={!recipients.length} onClick={() => {
          action.clearError(); setNotice(''); setEditor({});
        }}>Write a Little Letter</button><button className="relationship-button" disabled={letters.loading} onClick={() => void letters.refresh()}>Refresh letters</button></div>
        {!recipients.length && <p>A linked partner is needed to send letters.</p>}
        <nav className="relationship-actions letter-folders" aria-label="Letter folders">
          {(Object.keys(folders) as Folder[]).map(item => <button className="relationship-button" key={item} aria-pressed={item === folder}
            onClick={() => { setFolder(item); setPage(0); setNotice(''); action.clearError(); }}>{folders[item]}</button>)}
        </nav>
        <label className="relationship-field letter-search">Search by title<input type="search" maxLength={80} value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} /></label>
        <ResourceStatus {...letters} />
        {letters.data && <>
          {!letters.data.items.length && <p>{search ? 'No letters match this title.' : 'There are no letters on this page yet.'}</p>}
          <ul className="letter-grid">{letters.data.items.map(letter => <li key={letter.id}>
            <button className={`letter-envelope envelope-${letter.envelope}`} onClick={() => void openLetter(letter)} disabled={action.busy}>
              <span aria-hidden="true" className="letter-seal">{emblems[letter.seal]}</span>
              <strong>{letter.title}</strong>
              <small>{letter.sender_id === user ? `To ${name(letter.recipient_id)}` : `From ${name(letter.sender_id)}`} · {sentDate(letter.sent_at)}</small>
              {!letter.read_at && <small className="letter-unread">{letter.recipient_id === user ? 'Unread' : 'Unopened'}</small>}
            </button>
          </li>)}</ul>
          <PageControls page={page} more={letters.data.more} onChange={setPage} />
        </>}
      </>}
  </RelationshipDialog>;
}

function LetterEditor({ initial, recipients, navy, busy, onSave, onCancel }: {
  initial?: Letter; recipients: ProfileRow[]; navy: boolean; busy: boolean;
  onSave: (content: LetterContent, id: string, to: string) => Promise<boolean>; onCancel: () => void;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [to, setTo] = useState(initial?.recipient_id ?? recipients[0]?.id ?? '');
  const [draft, setDraft] = useState<LetterContent>({
    title: initial?.title ?? '', body: initial?.body ?? '', envelope: initial?.envelope ?? (navy ? 'navy' : 'rose'),
    seal: initial?.seal ?? 'heart', sticker: initial?.sticker ?? '',
  });
  const [error, setError] = useState('');
  const change = (patch: Partial<LetterContent>) => setDraft(current => ({ ...current, ...patch }));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.body.trim() || !to) { setError('Add a greeting, message, and recipient.'); return; }
    setError(''); void onSave({ ...draft, title: draft.title.trim(), body: draft.body.trim() }, id, to);
  }
  return <form className="letter-stationery" onSubmit={submit}><fieldset className="relationship-fields" disabled={busy}>
    <label className="relationship-field">To<select required disabled={!!initial} value={to} onChange={event => setTo(event.target.value)}>
      <option value="" disabled>Choose your person</option>{recipients.map(profile => <option value={profile.id} key={profile.id}>{profile.display_name}</option>)}</select></label>
    <label className="relationship-field">Greeting or title<input autoFocus required maxLength={120} value={draft.title} onChange={event => change({ title: event.target.value })} /></label>
    <label className="relationship-field">Your letter<textarea required rows={7} maxLength={5000} value={draft.body} onChange={event => change({ body: event.target.value })} /></label>
    <div className="relationship-pair">
      <label className="relationship-field">Envelope<select value={draft.envelope} onChange={event => change({ envelope: event.target.value as LetterContent['envelope'] })}>
        {Object.entries(envelopes).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
      <label className="relationship-field">Seal<select value={draft.seal} onChange={event => change({ seal: event.target.value as LetterContent['seal'] })}>
        {Object.entries(stickers).filter(([key]) => key).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
      <label className="relationship-field">Sticker<select value={draft.sticker} onChange={event => change({ sticker: event.target.value as LetterContent['sticker'] })}>
        {Object.entries(stickers).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
    </div>
    {error && <p role="alert" className="relationship-error">{error}</p>}
    <p className="relationship-muted">The sender can update or delete a letter until the recipient opens it.</p>
    <div className="relationship-actions"><button className="relationship-button primary">{initial ? 'Save letter' : 'Send letter'}</button>
      <button type="button" className="relationship-button" onClick={onCancel}>Cancel</button></div>
  </fieldset></form>;
}

