import { useCallback, useState, type FormEvent } from 'react';
import type { RelationshipRepository } from '../data/relationshipRepository';
import { useRelationshipAction, useRelationshipData } from '../hooks/useRelationshipData';
import { PHASES, prettyDate } from '../lib/period';
import { cyclePermissions, privateCycle, supportIdeas, type CyclePermissions, type SharedCycle as Projection } from '../lib/relationship';
import { RelationshipDialog, ResourceStatus } from './RelationshipDialog';

export function CycleSharing({ repository, onClose }: { repository: RelationshipRepository; onClose: () => void }) {
  const consent = useRelationshipData(useCallback(() => repository.cyclePermissions(), [repository]));
  const action = useRelationshipAction();
  return <RelationshipDialog title="Cycle sharing" description="Choose what Sarim can see. Changes take effect as soon as you save." busy={action.busy} onClose={onClose}>
    <ResourceStatus {...consent} />
    {consent.data !== undefined && <ConsentForm initial={consent.data ?? privateCycle} busy={action.busy} onSave={permissions => action.run(async () => {
      await repository.saveCyclePermissions(permissions, !!consent.data); onClose();
    })} />}
    {action.error && <p role="alert" className="relationship-error">{action.error}</p>}
  </RelationshipDialog>;
}

function ConsentForm({ initial, busy, onSave }: { initial: CyclePermissions; busy: boolean; onSave: (value: CyclePermissions) => Promise<boolean> }) {
  const [permissions, setPermissions] = useState(initial);
  function save(event: FormEvent) { event.preventDefault(); void onSave(permissions); }
  return <form onSubmit={save}><fieldset className="relationship-choice" disabled={busy}><legend>Share with Sarim</legend>
    {(Object.keys(cyclePermissions) as (keyof CyclePermissions)[]).map(key => <label key={key}>
      <input type="checkbox" checked={permissions[key]} onChange={event => setPermissions({ ...permissions, [key]: event.target.checked })} />{cyclePermissions[key]}
    </label>)}
    <p>Recorded dates can be shared separately. Your tracker notes and Daily Check-Ins stay private.</p>
    <div className="relationship-actions"><button className="relationship-button primary">{busy ? 'Saving…' : 'Save sharing choices'}</button>
      <button className="relationship-button" type="button" onClick={() => setPermissions(privateCycle)}>Clear all choices</button></div>
  </fieldset></form>;
}

const labels = { recorded: 'Recorded', manual: 'Manually set', estimate: 'Estimated' };

export function CycleSummary({ data }: { data: Projection }) {
  const shared = Object.keys(data).length > 0;
  return <section className="relationship-card"><h3>Cycle timeline</h3>
    {!shared && <p>Deena hasn’t shared cycle details.</p>}
    {shared && <ol className="shared-cycle-timeline">
      {'cycle_day' in data && <li><strong>Current cycle day</strong><span>{data.cycle_day ?? 'Unavailable'}</span></li>}
      {'phase' in data && <li><strong>Current phase</strong><span>{data.phase ? `${PHASES[data.phase.name].label} · ${labels[data.phase.source]}` : 'Unavailable'}</span></li>}
      {'phase_dates' in data && <li><strong>Phase dates</strong><span>{data.phase_dates ? `${prettyDate(data.phase_dates.start)} – ${prettyDate(data.phase_dates.end)} · ${labels[data.phase_dates.source]}` : 'No estimated dates available'}</span></li>}
      {'next_period' in data && <li><strong>Next period</strong><span>{data.next_period ? `${prettyDate(data.next_period.date)} · ${data.next_period.adjusted ? 'Manually adjusted forecast' : 'Estimated'}${data.next_period.overdue ? ' · Date has passed' : ''}` : 'No prediction available'}</span></li>}
    </ol>}
    {data.history && <details><summary>Recorded periods ({data.history.length})</summary><ul className="relationship-list">{data.history.map(period =>
      <li key={period.start}>{prettyDate(period.start)} – {period.end ? prettyDate(period.end) : 'End not recorded'} · Actual record</li>)}</ul></details>}
    {shared && <p className="relationship-muted">Calendar dates provide estimates. Confirming ovulation requires other information.</p>}
  </section>;
}

export function SharedCycle({ repository, supportFirst, onClose, onLetter }: {
  repository: RelationshipRepository; supportFirst: boolean; onClose: () => void; onLetter: () => void;
}) {
  const cycle = useRelationshipData(useCallback(() => repository.sharedCycle(), [repository]), true);
  const comfort = useRelationshipData(useCallback(() => repository.preferences(), [repository]), true);
  const ideas = supportIdeas(comfort.data ?? [], cycle.data?.phase?.name);
  const personal = ideas.filter(idea => idea.category !== 'Ideas to offer' && idea.category !== 'Little ways to connect');
  const other = ideas.slice(personal.length);
  const support = <section className="relationship-card support-card">
    <h3>How Can I Support Deena Today? 💙</h3>
    <ResourceStatus {...comfort} />
    {personal.length > 0 && <><h4>In Deena’s words</h4><ul className="relationship-list">
      {personal.map((item, i) => <li key={i}><small>{item.category}</small><p>“{item.text}”</p></li>)}
    </ul><p>Ask if one of these would feel helpful today.</p></>}
    <ul className="support-ideas">{other.slice(0, 3).map(item => <li key={item.text}>{item.text}</li>)}</ul>
    <button className="relationship-button primary" onClick={onLetter}>Write Her a Letter</button>
  </section>;
  const timeline = <div><ResourceStatus {...cycle} />{cycle.data && <CycleSummary data={cycle.data} />}</div>;
  return <RelationshipDialog title="Deena’s Period Tracker" wide onClose={onClose}>
    <div className="relationship-split">{supportFirst ? <>{support}{timeline}</> : <>{timeline}{support}</>}</div>
    <button className="relationship-button" onClick={() => { void cycle.refresh(); void comfort.refresh(); }}>Refresh shared details</button>
  </RelationshipDialog>;
}

