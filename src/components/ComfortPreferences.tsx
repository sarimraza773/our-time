import { useCallback, useState, type FormEvent } from 'react';
import type { RelationshipRepository } from '../data/relationshipRepository';
import { useRelationshipAction, useRelationshipData } from '../hooks/useRelationshipData';
import { comfortGroups, type ComfortCategory, type ComfortContent, type ComfortPreference } from '../lib/relationship';
import { RelationshipDialog, ResourceStatus } from './RelationshipDialog';

export function ComfortPreferences({ repository, onClose }: { repository: RelationshipRepository; onClose: () => void }) {
  const load = useCallback(() => repository.preferences(), [repository]);
  const preferences = useRelationshipData(load);
  const action = useRelationshipAction();
  const [editor, setEditor] = useState<{ category: ComfortCategory; item?: ComfortPreference }>();
  const save = (value: ComfortContent, id?: string) => action.run(async () => {
    await repository.savePreference(value, id);
    setEditor(undefined);
    await preferences.refresh();
  });
  const remove = (id: string) => action.run(async () => { await repository.deletePreference(id); await preferences.refresh(); });
  return <RelationshipDialog title="My Comfort Preferences ♡" description="Save what helps you feel cared for. Choose which individual preferences Sarim can read." wide busy={action.busy} onClose={onClose}>
    <ResourceStatus {...preferences} />
    {action.error && <p className="relationship-error" role="alert">{action.error}</p>}
    <div className="relationship-grid">{preferences.data && (Object.keys(comfortGroups) as ComfortCategory[]).map(category => {
      const group = comfortGroups[category];
      const entries = (preferences.data ?? []).filter(item => item.category === category);
      return <section className="relationship-card" key={category}><h3>{group.title}</h3>
        {category === 'happy' && <p>Think favorite snacks, drinks, activities, or small gestures.</p>}
        <fieldset className="relationship-choice" disabled={action.busy}><legend>Examples</legend>
          {group.examples.length ? group.examples.map(example => {
            const saved = entries.find(item => item.preference === example);
            return <label key={example}><input type="checkbox" checked={!!saved} onChange={() => {
              if (saved) void remove(saved.id); else void save({ category, preference: example, shared: false });
            }} />{example}</label>;
          }) : <span>Add something you enjoy below.</span>}
        </fieldset>
        <ul className="relationship-list">{entries.map(item => <li key={item.id}>
          <strong>{item.preference}</strong>
          <label className="relationship-check"><input type="checkbox" disabled={action.busy} checked={item.shared}
            onChange={event => { void save({ category, preference: item.preference, shared: event.target.checked }, item.id); }} />Share with Sarim</label>
          <div className="relationship-actions"><button className="relationship-button" disabled={action.busy} onClick={() => setEditor({ category, item })}>Edit</button>
            <button className="relationship-button danger" disabled={action.busy} onClick={() => { if (window.confirm('Delete this comfort preference?')) void remove(item.id); }}>Delete</button></div>
        </li>)}</ul>
        {editor?.category === category ? <PreferenceEditor key={editor.item?.id ?? category} initial={editor.item} busy={action.busy}
          onCancel={() => setEditor(undefined)} onSave={(preference, shared) => save({ category, preference, shared }, editor.item?.id)} />
          : <button className="relationship-button" disabled={action.busy} onClick={() => setEditor({ category })}>Add custom preference</button>}
      </section>;
    })}</div>
  </RelationshipDialog>;
}

function PreferenceEditor({ initial, busy, onSave, onCancel }: {
  initial?: ComfortPreference; busy: boolean; onSave: (text: string, shared: boolean) => Promise<boolean>; onCancel: () => void;
}) {
  const [text, setText] = useState(initial?.preference ?? '');
  const [shared, setShared] = useState(initial?.shared ?? false);
  function submit(event: FormEvent) { event.preventDefault(); if (text.trim()) void onSave(text.trim(), shared); }
  return <form onSubmit={submit}><fieldset className="relationship-fields" disabled={busy}>
    <label className="relationship-field">Preference<input autoFocus required maxLength={240} value={text} onChange={event => setText(event.target.value)} /></label>
    <label className="relationship-check"><input type="checkbox" checked={shared} onChange={event => setShared(event.target.checked)} />Share with Sarim</label>
    <div className="relationship-actions"><button className="relationship-button primary">Save preference</button>
      <button type="button" className="relationship-button" onClick={onCancel}>Cancel</button></div>
  </fieldset></form>;
}

