import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { calendarId, outsider, users } from '../test/calendarFixtures';
import { addDays, cycleModel, cycleToday, type CycleSettings, type PeriodEntry } from '../lib/period';
import type { CyclePrediction, PhasePlan } from '../lib/cyclePlanning';

let db: PGlite;
const memory = '11111111-0000-4000-8000-000000000003';
const strip = '11111111-0000-4000-8000-000000000004';
const letter = '11111111-0000-4000-8000-000000000005';
const otherCalendar = '11111111-0000-4000-8000-000000000006';
const photo = `${calendarId}/${users.deena}/wall/${memory}/11111111-0000-4000-8000-000000000007.jpg`;
const boothPhotos = [1, 2, 3].map(num => `${calendarId}/${users.deena}/${num}.jpg`);
const day = cycleToday();
const query = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await db.query<T>(sql, args)).rows;
const count = async (table: string) => (await query<{ count: number }>(`select count(*)::int as count from ${table}`))[0].count;
async function login(user: string) {
  await db.exec('set local role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,true)", [user]);
}
async function rejected(action: () => Promise<unknown>, message: RegExp) {
  await db.exec('savepoint denied');
  await expect(action()).rejects.toThrow(message);
  await db.exec('rollback to savepoint denied');
}
const share = () => query<{ value: unknown }>('select public.read_shared_cycle($1) as value', [calendarId]).then(rows => rows[0].value);
const addPeriod = (start: string, end: string) => query('insert into period_entries(start_date,end_date,notes) values($1,$2,$3)', [start, end, 'Synthetic private note']);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users(id uuid primary key);
    create role anon;
    create role authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated;
    create schema realtime;
    create table realtime.messages(extension text, topic text, payload jsonb, private boolean);
    alter table realtime.messages enable row level security;
    grant usage on schema realtime to authenticated;
    grant select on realtime.messages to authenticated;
    create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic',true) $$;
    create function realtime.send(payload jsonb,event text,topic text,private boolean) returns void language sql as $$
      insert into realtime.messages values('broadcast',topic,payload,private) $$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to anon,authenticated;
    grant select,insert,update,delete on storage.objects to anon,authenticated;
    create publication supabase_realtime;
  `);
  const migrations = [
    '202609260001_shared_calendar', '202610190001_photobooth', '202611170001_shared_diary', '202611210001_event_colors_and_repeats',
    '202611220001_custom_event_colors', '202611220002_private_period_tracker', '202611220003_shared_period_tracker', '202611220004_phase_plans_and_predictions',
    '202612050001_cycle_consent', '202612050002_relationship_features',
  ];
  for (const name of migrations) await db.exec(readFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), 'utf8'));
  await query('insert into auth.users values ($1),($2),($3)', [users.deena, users.sarim, outsider]);
  await query("insert into profiles(id,display_name,person_key,timezone) values ($1,'Deena','deena','Asia/Kuala_Lumpur'),($2,'Sarim','sarim','America/New_York')", [users.deena, users.sarim]);
  await query("insert into shared_calendars(id,name) values ($1,'Example calendar'),($2,'Other calendar')",[calendarId, otherCalendar]);
  await query('insert into calendar_members(calendar_id,user_id) values ($1,$2),($1,$3)', [calendarId, users.deena, users.sarim]);
}, 30000);
beforeEach(async () => { await db.exec('begin'); });
afterEach(async () => { await db.exec('rollback'); });
afterAll(async () => { await db?.close(); });

describe('Our Time relationship features under authenticated PostgreSQL roles', () => {
  it('keeps daily check-ins private through edits to the entry and other sharing settings', async () => {
    await login(users.deena);
    await query("insert into daily_check_ins(day,mood,note,symptoms) values($1,'Tired','Synthetic private text',array['Headache'])", [day]);
    await query("update daily_check_ins set mood='Calm', energy='Low' where day=$1", [day]);
    await query('insert into cycle_sharing(phase,history) values(true,true)');
    expect(await count('daily_check_ins')).toBe(1);
    await login(users.sarim);
    expect(await count('daily_check_ins')).toBe(0);
    await rejected(() => query('insert into daily_check_ins(user_id,day) values($1,$2)', [users.deena, day]), /row-level security/);
    expect(await query("update daily_check_ins set mood='Happy' returning mood")).toEqual([]);
    await login(outsider); expect(await count('daily_check_ins')).toBe(0);
    await login(users.deena);
    expect(await query('delete from daily_check_ins returning mood')).toEqual([{ mood: 'Calm' }]);
  });
  it('shares individual preferences and revokes direct reads with no partner edits', async () => {
    await login(users.deena);
    await query("insert into comfort_preferences(category,preference) values('tired','Warm drinks'),('stressed','Quiet day')");
    expect(await count('comfort_preferences')).toBe(2);
    await login(users.sarim); expect(await count('comfort_preferences')).toBe(0);
    await login(users.deena); await query("update comfort_preferences set shared=true where category='tired'");
    await login(users.sarim);
    expect(await query('select preference from comfort_preferences')).toEqual([{ preference: 'Warm drinks' }]);
    expect(await query("update comfort_preferences set preference='Changed' returning preference")).toEqual([]);
    expect(await query('delete from comfort_preferences returning preference')).toEqual([]);
    await login(outsider); expect(await count('comfort_preferences')).toBe(0);
    await login(users.deena); await query("update comfort_preferences set shared=false where category='tired'");
    await login(users.sarim); expect(await count('comfort_preferences')).toBe(0);
  });
  it('replaces legacy linked read/write with separately revocable projections and no raw notes', async () => {
    await login(users.deena);
    await addPeriod(addDays(day,-66),addDays(day,-62));
    await addPeriod(addDays(day,-38),addDays(day,-34));
    await addPeriod(addDays(day,-10),addDays(day,-6));
    await login(users.sarim);
    expect(await share()).toEqual({});
    for (const table of ['period_entries','cycle_settings','cycle_phase_plans','cycle_predictions','cycle_sharing']) expect(await count(table)).toBe(0);
    await rejected(() => query('select public.delete_cycle_tracker_data()'), /access required/);
    await rejected(() => query('select public.sync_cycle_predictions()'), /access required/);
    await rejected(() => query("select public.save_cycle_phase_plan($1,'[]',false,null)", [day]), /access required/);
    await rejected(() => query('select public.dismiss_cycle_prediction($1,now())', [memory]), /access required/);
    await rejected(() => query("select public.confirm_cycle_prediction($1,$2,null,'',now())",[memory,day]), /access required/);
    await rejected(() => query('select public.cycle_current_projection($1,$2)', [users.deena, day]), /permission denied/);
    await rejected(() => query('insert into cycle_sharing(user_id,phase) values($1,true)', [users.deena]), /row-level security/);
    await rejected(() => query('insert into period_entries(user_id,start_date) values($1,$2)', [users.deena,day]), /row-level security/);
    expect(await query("update period_entries set notes='changed' returning id")).toEqual([]);
    await login(users.deena);
    await query('insert into cycle_sharing(phase,next_period) values(true,true)');
    await login(users.sarim);
    expect(await share()).toEqual({
      phase: { name: 'follicular', source: 'estimate' },
      next_period: { date: addDays(day,18), adjusted: false, overdue: false },
    });
    await login(users.deena);
    await query('update cycle_sharing set phase=false,next_period=false,phase_dates=true');
    await login(users.sarim);
    expect(await share()).toEqual({ phase_dates: { start: addDays(day,-5), end: addDays(day,2), source: 'estimate' } });
    await login(users.deena); await query('update cycle_sharing set phase_dates=false,cycle_day=true,history=true');
    await login(users.sarim);
    expect(await share()).toEqual({ cycle_day: 11, history: [
      { start: addDays(day,-10), end: addDays(day,-6) },
      { start: addDays(day,-38), end: addDays(day,-34) },
      { start: addDays(day,-66), end: addDays(day,-62) },
    ] });
    expect(await query('select public.read_shared_cycle($1) as value', [otherCalendar])).toEqual([{ value: {} }]);
    await login(outsider); expect(await share()).toEqual({});
    await login(users.deena); await query('update cycle_sharing set cycle_day=false,history=false');
    expect(await count('period_entries')).toBe(3);
    await login(users.sarim); expect(await share()).toEqual({});
  });
  it('matches the owner’s dates through phase changes, predictions, manual plans and a missed forecast', async () => {
    await login(users.deena);
    await addPeriod(addDays(day,-85),addDays(day,-81));
    await addPeriod(addDays(day,-57),addDays(day,-53));
    const anchor = addDays(day,-29);
    await addPeriod(anchor,addDays(anchor,4));
    const compare = async (dates: string[]) => {
      const entries = await query<PeriodEntry>('select id,user_id,start_date::text,end_date::text,notes,updated_at::text from period_entries');
      const [settings] = await query<CycleSettings>('select *,override_anchor::text,expected_next_date::text,missed_prediction_on::text from cycle_settings');
      const plans = await query<PhasePlan>('select *,cycle_start_date::text from cycle_phase_plans');
      const predictions = await query<CyclePrediction>('select *,anchor_start::text,start_date::text,end_date::text from cycle_predictions');
      await db.exec('reset role');
      for (const date of dates) {
        const model = cycleModel(entries.filter(row => row.start_date<=date),settings ?? null,date,plans,predictions);
        const current = model.current;
        const source = current.recorded ? 'recorded' : current.manual ? 'manual' : 'estimate';
        expect(await query('select public.cycle_current_projection($1,$2) as value',[users.deena,date])).toEqual([{ value: {
          phase: current.phase ? { name: current.phase, source } : null,
          phase_dates: current.phase && !current.recorded ? { start: current.start, end: current.end, source } : null,
          next_period: model.next ? { date: model.next, adjusted: !!(model.overrideActive && settings?.expected_next_date), overdue: model.overdue } : null,
          cycle_day: current.cycleDay,
        } }]);
      }
      await login(users.deena);
    };
    await compare([0,5,13,20,28,29].map(offset => addDays(anchor,offset)));
    await query("insert into cycle_settings(override_anchor,missed_prediction_on) values($1,$2)", [anchor,day]);
    await compare([day]);
    const phases = [
      {phase:'menstruation',start_date:anchor,end_date:addDays(anchor,4)},
      {phase:'follicular',start_date:addDays(anchor,5),end_date:addDays(anchor,10)},
      {phase:'ovulation',start_date:addDays(anchor,11),end_date:addDays(anchor,14)},
      {phase:'luteal',start_date:addDays(anchor,15),end_date:day},
    ];
    await query('select public.save_cycle_phase_plan($1,$2::jsonb,false,null)', [anchor,JSON.stringify(phases)]);
    await compare([day]);
    await query('update cycle_settings set expected_next_date=$1,missed_prediction_on=null', [addDays(day,4)]);
    await compare([day]);
  });
  it('clears sharing choices when the owner deletes all tracker data', async () => {
    await login(users.deena);
    await addPeriod(addDays(day,-6),addDays(day,-2));
    await query('insert into cycle_sharing(history) values(true)');
    await query('select public.delete_cycle_tracker_data()');
    expect(await count('cycle_sharing')).toBe(0);
    expect(await count('period_entries')).toBe(0);
    await login(users.sarim);
    expect(await share()).toEqual({});
  });
  it('protects wall uploads until commit, keeps favorites personal, and hides deleted media', async () => {
    await login(users.deena);
    await query("insert into storage.objects(bucket_id,name) values('our-time-memories',$1)", [photo]);
    expect(await count('storage.objects')).toBe(0);
    await rejected(() => query("insert into memory_wall(id,calendar_id,title,day,frame,media_paths) values($1,$2,'Wrong card',$3,'cream',array[$4])",
      [letter,calendarId,day,photo]), /Invalid memory photo/);
    await query("insert into memory_wall(id,calendar_id,title,day,frame,media_paths) values($1,$2,'Shared memory',$3,'cream',array[$4])",
      [memory,calendarId,day,photo]);
    await query('insert into memory_wall_favorites(memory_id) values($1)', [memory]);
    await login(users.sarim);
    expect(await count('memory_wall')).toBe(1);
    expect(await count('storage.objects')).toBe(1);
    expect(await count('memory_wall_favorites')).toBe(0);
    expect(await query("update memory_wall set title='Changed' returning id")).toEqual([]);
    expect(await query('delete from memory_wall returning id')).toEqual([]);
    await rejected(() => query("insert into storage.objects(bucket_id,name) values('our-time-memories',$1)", [photo.replace('000000000007','000000000008')]), /row-level security/);
    await login(outsider); expect(await count('memory_wall')).toBe(0); expect(await count('storage.objects')).toBe(0);
    await login(users.deena); await query("update memory_wall set caption='Updated caption'");
    await login(users.sarim); expect(await query('select caption from memory_wall')).toEqual([{ caption: 'Updated caption' }]);
    await login(users.deena); await query('delete from memory_wall');
    expect(await count('storage.objects')).toBe(0); expect(await count('memory_wall_favorites')).toBe(0);
  });
  it('links an existing photobooth strip without moving its objects or crossing calendar boundaries', async () => {
    await login(users.deena);
    for (const path of boothPhotos) await query("insert into storage.objects(bucket_id,name) values('our-time-memories',$1)", [path]);
    const metadata = { id: strip, calendar_id: calendarId, title: 'Sample strip', mode: 'solo', shot_count: 3, frame: 'blue', stickers: [] };
    await query('select public.save_photo_contribution($1,$2)', [JSON.stringify(metadata),boothPhotos]);
    const link = "insert into memory_wall(id,calendar_id,source_id,title,day,frame) values($1,$2,$3,'From the booth',$4,'blue')";
    await db.exec('reset role');
    await rejected(() => query(link,[memory,otherCalendar,strip,day]), /foreign key/);
    await login(users.deena);
    await query(link,[memory,calendarId,strip,day]);
    await login(users.sarim);
    expect(await count('memory_wall')).toBe(1);
    expect(await count('photo_contributions')).toBe(1);
    expect(await count('storage.objects')).toBe(3);
    await login(users.deena); await query('delete from memory_wall');
    expect(await count('photo_memories')).toBe(1); expect(await count('storage.objects')).toBe(3);
  });
  it('keeps letters between the participants and lets the recipient mark them read atomically', async () => {
    const send = "insert into little_letters(id,calendar_id,recipient_id,title,body,envelope,seal) values($1,$2,$3,'A letter','Synthetic note','navy','heart')";
    await login(users.deena);
    await rejected(() => query(send,[letter,otherCalendar,users.sarim]), /row-level security/);
    await query(send,[letter,calendarId,users.sarim]);
    expect(await query('select read_at from little_letters')).toEqual([{ read_at: null }]);
    await rejected(() => query('select public.open_little_letter($1)',[letter]), /unavailable/);
    await query("update little_letters set title='Edited while unopened'");
    await login(outsider);
    expect(await count('little_letters')).toBe(0);
    await rejected(() => query('select public.open_little_letter($1)',[letter]), /unavailable/);
    await login(users.sarim);
    expect(await query("update little_letters set title='Changed by recipient' returning title")).toEqual([]);
    await rejected(() => query('update little_letters set read_at=now()'), /permission denied/);
    expect(await query('select (public.open_little_letter($1)).title',[letter])).toEqual([{ title: 'Edited while unopened' }]);
    await query('insert into little_letter_favorites(letter_id) values($1)',[letter]);
    expect(await count('little_letter_favorites')).toBe(1);
    await login(users.deena);
    expect(await count('little_letter_favorites')).toBe(0);
    expect(await query('select read_at is not null as opened from little_letters')).toEqual([{ opened: true }]);
    expect(await query("update little_letters set title='Changed after reading' returning title")).toEqual([]);
    expect(await query('delete from little_letters returning id')).toEqual([]);
  });
  it('keeps all new tables off Realtime and denies anonymous tables, consent RPC, and media', async () => {
    expect(await query("select tablename from pg_publication_tables where pubname='supabase_realtime'")).toEqual([]);
    await db.exec('set local role anon');
    for (const table of ['memory_wall','little_letters','daily_check_ins','comfort_preferences','cycle_sharing']) {
      await rejected(() => query(`select * from ${table}`), /permission denied/);
    }
    await rejected(() => query('select public.read_shared_cycle($1)',[calendarId]), /permission denied/);
    await rejected(() => query('select public.open_little_letter($1)',[letter]), /permission denied/);
    expect(await count('storage.objects')).toBe(0);
  });
});

