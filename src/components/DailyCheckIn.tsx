import { useCallback, useState, type FormEvent } from 'react';
import { dateOnly, prettyDate } from '../lib/period';
import { comfortChoices, energyLevels, moods, newCheckIn, sleepChoices, symptomChoices, type CheckIn, type CheckInContent } from '../lib/relationship';
import type { RelationshipRepository } from '../data/relationshipRepository';
import { useRelationshipAction, useRelationshipData } from '../hooks/useRelationshipData';
import { RelationshipDialog, ResourceStatus } from './RelationshipDialog';

function useCheckInMonth(repository: RelationshipRepository, day: string) {
  const month = day.slice(0, 7);
  const start = month + '-01';
  const end = dateOnly(start).plus({ months: 1 }).toISODate()!;
  return useRelationshipData(useCallback(() => repository.checkIns(start, end), [repository, start, end]));
}

export function DailyCheckIn({ repository, today, onClose }: { repository: RelationshipRepository; today: string; onClose: () => void }) {
  const [day, setDay] = useState(today);
  const month = useCheckInMonth(repository, day);
  const action = useRelationshipAction();
  const original = month.data?.find(entry => entry.day === day);
  const moodCounts = new Map<string, number>();
  for (const entry of month.data ?? []) if (entry.mood) moodCounts.set(entry.mood, (moodCounts.get(entry.mood) ?? 0) + 1);
  return <RelationshipDialog title="My Daily Check-In" description="A private space for how you feel and what would help today." wide busy={action.busy} onClose={onClose}>
    <div className="relationship-split">
      <section>
        <label className="relationship-field">Check-in date<input type="date" min="1900-01-01" max={today} value={day} disabled={action.busy}
          onChange={event => { if (event.target.validity.valid && event.target.value) { action.clearError(); setDay(event.target.value); } }} /></label>
        <ResourceStatus {...month} />
        {month.data && <CheckInEditor key={day} original={original} busy={action.busy} onSave={content => action.run(async () => {
          await repository.saveCheckIn(day, content, !!original); await month.refresh();
        })} onDelete={original ? () => action.run(async () => { await repository.deleteCheckIn(day); await month.refresh(); }) : undefined} />}
        {action.error && <p className="relationship-error" role="alert">{action.error}</p>}
      </section>
      <section className="relationship-card">
        <h3>{dateOnly(day).toFormat('LLLL yyyy')}</h3>
        {month.data && <><p>{month.data.length} {month.data.length === 1 ? 'check-in' : 'check-ins'} this month</p>
          {moodCounts.size > 0 && <ul className="mood-summary">{[...moodCounts].map(([mood, count]) => <li key={mood}>{mood} <strong>{count}</strong></li>)}</ul>}
          <ul className="relationship-list">{month.data.map(entry => <li key={entry.day}><button className="relationship-button" disabled={action.busy} aria-pressed={day === entry.day}
            onClick={() => { action.clearError(); setDay(entry.day); }}>{prettyDate(entry.day)}{entry.mood && ` · ${entry.mood}`}</button></li>)}</ul>
        </>}
      </section>
    </div>
  </RelationshipDialog>;
}

function CheckInEditor({ original, busy, onSave, onDelete }: {
  original?: CheckIn; busy: boolean; onSave: (entry: CheckInContent) => Promise<boolean>; onDelete?: () => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<CheckInContent>(() => {
    if (!original) return newCheckIn();
    const { day: _day, user_id: _user, ...content } = original;
    return content;
  });
  const [customMood, setCustomMood] = useState(!!draft.mood && !moods.includes(draft.mood));
  const change = (patch: Partial<CheckInContent>) => setDraft(current => ({ ...current, ...patch }));
  const toggle = (key: 'comfort' | 'symptoms', value: string) => change({ [key]: draft[key].includes(value) ? draft[key].filter(item => item !== value) : [...draft[key], value] });
  function save(event: FormEvent) {
    event.preventDefault();
    void onSave({ ...draft, mood: draft.mood.trim() });
  }
  return <form onSubmit={save}><fieldset className="relationship-fields" disabled={busy}>
    <div className="relationship-pair">
      <label className="relationship-field">Mood<select value={customMood ? 'custom' : draft.mood} onChange={event => {
        setCustomMood(event.target.value === 'custom'); change({ mood: event.target.value === 'custom' ? '' : event.target.value });
      }}><option value="">Choose a mood</option>{moods.map(mood => <option key={mood}>{mood}</option>)}<option value="custom">Custom mood</option></select></label>
      <label className="relationship-field">Energy level<select value={draft.energy} onChange={event => change({ energy: event.target.value })}>
        <option value="">Choose an energy level</option>{energyLevels.map(level => <option key={level}>{level}</option>)}</select></label>
    </div>
    {customMood && <label className="relationship-field">Custom mood<input maxLength={80} value={draft.mood} onChange={event => change({ mood: event.target.value })} /></label>}
    <label className="relationship-field">How I’m Feeling<textarea rows={4} maxLength={2000} placeholder="What’s on your mind today?" value={draft.note} onChange={event => change({ note: event.target.value })} /></label>
    <fieldset className="relationship-choice"><legend>What Would Help Today?</legend>
      {comfortChoices.map(item => <label key={item}><input type="checkbox" checked={draft.comfort.includes(item)} onChange={() => toggle('comfort', item)} />{item}</label>)}
    </fieldset>
    <label className="relationship-field">Something else that would help<input maxLength={200} value={draft.custom_comfort} onChange={event => change({ custom_comfort: event.target.value })} /></label>
    <fieldset className="relationship-choice"><legend>Physical observations</legend>
      {symptomChoices.map(item => <label key={item}><input type="checkbox" checked={draft.symptoms.includes(item)} onChange={() => toggle('symptoms', item)} />{item}</label>)}
    </fieldset>
    <div className="relationship-pair">
      <label className="relationship-field">Other observations<input maxLength={200} value={draft.custom_symptoms} onChange={event => change({ custom_symptoms: event.target.value })} /></label>
      <label className="relationship-field">Sleep quality<select value={draft.sleep} onChange={event => change({ sleep: event.target.value })}>
        <option value="">Choose sleep quality</option>{sleepChoices.map(option => <option key={option}>{option}</option>)}</select></label>
    </div>
    <div className="relationship-actions"><button className="relationship-button primary">{busy ? 'Saving…' : 'Save check-in'}</button>
      {onDelete && <button type="button" className="relationship-button danger" onClick={() => { if (window.confirm('Delete this check-in?')) void onDelete(); }}>Delete check-in</button>}
    </div>
  </fieldset></form>;
}

export function CycleCheckIn({ repository, day }: { repository: RelationshipRepository; day: string }) {
  const month = useCheckInMonth(repository, day);
  const entry = month.data?.find(item => item.day === day);
  const observations = entry ? [...entry.symptoms, entry.custom_symptoms, entry.sleep && `Sleep: ${entry.sleep}`].filter(Boolean) : [];
  return <div className="cycle-inspection">
    <ResourceStatus {...month} />
    {month.data && (entry ? <><p>{entry.mood || 'Mood not recorded'}{entry.energy && ` · ${entry.energy} energy`}</p>
      {observations.length > 0 && <p>{observations.join(' · ')}</p>}</> : <p>No check-in for this date.</p>)}
  </div>;
}

