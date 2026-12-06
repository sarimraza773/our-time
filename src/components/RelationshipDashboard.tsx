import { useCallback, useState } from 'react';
import { DateTime } from 'luxon';
import type { RelationshipRepository } from '../data/relationshipRepository';
import type { PeriodRepository } from '../data/periodRepository';
import type { CalendarEvent, OwnerId } from '../types';
import { cycleModel, dateOnly, PHASES } from '../lib/period';
import { gesture, type WallMemory } from '../lib/relationship';
import { useRelationshipData } from '../hooks/useRelationshipData';
import { RelationshipDialog } from './RelationshipDialog';
import { MemoryPhotos } from './MemoryWall';
import { CycleSummary } from './SharedCycle';

export type RoomPanel = 'wall' | 'letters' | 'compose' | 'check-in' | 'comfort' | 'sharing' | 'period' | 'support' | 'world' | 'booth' | 'diary';

export function RoomNavigation({ person, onOpen, onCalendar, onSignOut }: {
  person: OwnerId; onOpen: (panel: RoomPanel) => void; onCalendar: () => void; onSignOut: () => void;
}) {
  const name = person === 'deena' ? 'Deena' : 'Sarim';
  return <header className="room-navigation">
    <div className="room-brand"><div className="room-heart" aria-hidden="true">♥</div><div><strong>Our Time</strong><p>{name}’s room</p></div></div>
    <nav aria-label="Our Time rooms and features">
      <button onClick={onCalendar}>Shared Calendar</button>
      <button onClick={() => onOpen('world')}>Our Little World</button>
      <button onClick={() => onOpen('wall')}>Memory Wall</button>
      <button onClick={() => onOpen('letters')}>Little Letters</button>
      <button onClick={() => onOpen('period')}>{person === 'deena' ? 'Period Tracker' : 'Deena’s Period Tracker'}</button>
      {person === 'deena' ? <>
        <button onClick={() => onOpen('check-in')}>My Daily Check-In</button>
        <button onClick={() => onOpen('comfort')}>Comfort Preferences</button>
      </> : <button onClick={() => onOpen('support')}>Support Deena</button>}
      <button onClick={() => onOpen('diary')}>Diary</button>
      <button onClick={() => onOpen('booth')}>Photobooth</button>
    </nav>
    <button className="room-sign-out" onClick={onSignOut}>Sign out</button>
  </header>;
}

export function RelationshipDashboard({ repository, periodRepository, user, person, today, upcoming, onOpen, onMemory, onClose }: {
  repository: RelationshipRepository; periodRepository: PeriodRepository | null; user: string; person: OwnerId; today: string;
  upcoming: CalendarEvent[]; onOpen: (panel: RoomPanel) => void; onMemory: (memory: WallMemory) => void; onClose: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const memory = useRelationshipData(useCallback(() => repository.memoryOfDay(today), [repository, today]));
  const favorite = useRelationshipData(useCallback(() => repository.favoriteMemoryPreview(), [repository]));
  const unread = useRelationshipData(useCallback(() => repository.unreadCount(user), [repository, user]), true);
  const prefs = useRelationshipData(useCallback(() => person === 'sarim' ? repository.preferences() : Promise.resolve([]), [person, repository]), true);
  const month = today.slice(0, 7) + '-01';
  const nextMonth = dateOnly(month).plus({ months: 1 }).toISODate()!;
  const checkIn = useRelationshipData(useCallback(async () => {
    if (person !== 'deena') return undefined;
    const entries = await repository.checkIns(month, nextMonth);
    return entries.find(entry => entry.day === today)?.mood;
  }, [month, nextMonth, person, repository, today]));
  const cycle = useRelationshipData(useCallback(async () => {
    if (person === 'sarim') return { shared: await repository.sharedCycle() };
    if (!periodRepository) return {};
    const snapshot = await periodRepository.load(user);
    return { private: cycleModel(snapshot.entries, snapshot.settings, today, snapshot.phasePlans, snapshot.predictions).current };
  }, [person, periodRepository, repository, today, user]), true);
  return <RelationshipDialog title="Our Little World" wide onClose={onClose}>
    <div className="relationship-grid little-world">
      <section className="relationship-card"><h3>Today’s Little Gesture ♡</h3><p>{gesture(today, offset, prefs.data ?? [])}</p>
        <button className="relationship-button" onClick={() => setOffset(value => value + 1)}>Another suggestion</button></section>
      <section className="relationship-card world-memory"><h3>Remember This? ♡</h3>
        {memory.data ? <><MemoryPhotos repository={repository} memory={memory.data} />
          <button className="relationship-button" onClick={() => onMemory(memory.data!)}>{memory.data.title}</button></>
          : memory.data === null ? <p>Save the first memory on your wall.</p> : <p>{memory.error || 'Opening your memories…'}</p>}
        {favorite.data && <button className="relationship-button" onClick={() => onMemory(favorite.data!)}>♥ {favorite.data.title}</button>}
        <button className="relationship-button" onClick={() => onOpen('wall')}>Visit the Memory Wall</button>
      </section>
      <section className="relationship-card"><h3>Little Letters ♡</h3>
        {unread.data !== undefined && <p>{unread.data ? `${unread.data} unread ${unread.data === 1 ? 'letter' : 'letters'}` : 'You’re all caught up.'}</p>}
        <div className="relationship-actions"><button className="relationship-button primary" onClick={() => onOpen('compose')}>Write a Little Letter</button>
          <button className="relationship-button" onClick={() => onOpen('letters')}>Open collection</button></div></section>
      <section className="relationship-card"><h3>Coming up together</h3>
        {upcoming.length ? <ul className="relationship-list">{upcoming.map(event =>
          <li key={event.id}><strong>{event.title}</strong><small>{DateTime.fromISO(event.startUtc).toLocal().toFormat('ccc, LLL d · h:mm a')}</small></li>)}</ul> : <p>No shared events in the next 14 days.</p>}
        <div className="relationship-actions"><button className="relationship-button" onClick={() => onOpen('booth')}>Photobooth &amp; Together Strips</button>
          <button className="relationship-button" onClick={() => onOpen('diary')}>Diary &amp; Bookshelf</button></div>
      </section>
      {person === 'deena' && <section className="relationship-card"><h3>Your private space</h3>
        {checkIn.data && <p>Today’s mood · {checkIn.data}</p>}
        {cycle.data?.private?.phase && <p>{PHASES[cycle.data.private.phase].label} · {cycle.data.private.recorded ? 'Recorded period' : cycle.data.private.manual ? 'Manually set' : 'Estimated phase'}</p>}
        <div className="relationship-actions"><button className="relationship-button" onClick={() => onOpen('check-in')}>My Daily Check-In</button>
          <button className="relationship-button" onClick={() => onOpen('comfort')}>Update Comfort Preferences</button>
          <button className="relationship-button" onClick={() => onOpen('period')}>Period Tracker</button></div>
      </section>}
      {person === 'sarim' && <><section className="relationship-card"><h3>Support Deena</h3>
        <button className="relationship-button" onClick={() => onOpen('support')}>How Can I Support Deena?</button></section>
        {cycle.data?.shared && Object.keys(cycle.data.shared).length > 0 && <CycleSummary data={cycle.data.shared} />}
      </>}
    </div>
  </RelationshipDialog>;
}

