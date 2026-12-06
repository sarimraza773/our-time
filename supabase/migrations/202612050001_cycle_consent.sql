begin;

-- All existing raw policies and tracker write RPCs resolve through this function.
-- Keep their validation and data intact while narrowing authorization to the owner.
create or replace function public.cycle_tracker_owner_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.profiles where id=(select auth.uid()) and person_key='deena';
$$;

create table public.cycle_sharing (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  phase boolean not null default false,
  next_period boolean not null default false,
  phase_dates boolean not null default false,
  cycle_day boolean not null default false,
  history boolean not null default false
);
alter table public.cycle_sharing enable row level security;
revoke all on public.cycle_sharing from public,anon,authenticated;
grant select,insert on public.cycle_sharing to authenticated;
grant update (phase,next_period,phase_dates,cycle_day,history) on public.cycle_sharing to authenticated;
create policy cycle_consent_owner on public.cycle_sharing for all to authenticated
  using (user_id=(select public.cycle_tracker_owner_id()))
  with check (user_id=(select public.cycle_tracker_owner_id()));

-- Deleting the tracker also resets the owner's sharing choices.
create or replace function public.delete_cycle_tracker_data() returns void
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  target := public.cycle_tracker_owner_id();
  if target is null then raise exception 'Private tracker access required' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target::text,220002));
  delete from public.period_entries where user_id=target;
  delete from public.cycle_settings where user_id=target;
  delete from public.cycle_phase_plans where user_id=target;
  delete from public.cycle_predictions where user_id=target;
  delete from public.cycle_sharing where user_id=target;
end;
$$;

-- Internal date-only counterpart of cycleModel(...).current. Public callers cannot
-- supply a date to reconstruct a private history or read the internal projection.
create function public.cycle_current_projection(target uuid, today date) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  prefs public.cycle_settings%rowtype;
  anchor public.period_entries%rowtype;
  total integer; cycle_days integer; bleeding integer; expected date;
  span_start date; span_end date; period_end date; ov_start date; ov_end date;
  adjusted boolean := false; suppressed boolean := false;
  current_phase text; source text; day_number integer; phase_name text;
  plan jsonb;
begin
  select * into prefs from public.cycle_settings where user_id=target;
  select * into anchor from public.period_entries
    where user_id=target and start_date<=today order by start_date desc limit 1;
  select count(*) into total from public.period_entries where user_id=target and start_date<=today;
  bleeding := coalesce(prefs.period_duration,5);
  if anchor.id is not null then
    day_number := today-anchor.start_date+1;
    if prefs.estimate_mode='manual' then
      cycle_days := prefs.cycle_length;
    elsif total>=3 then
      select round((percentile_cont(0.5) within group(order by days))::numeric)::integer into cycle_days
      from (select days from (
        select start_date,start_date-lag(start_date) over(order by start_date) as days
        from public.period_entries where user_id=target and start_date<=today
      ) gaps where days is not null order by start_date desc limit 6) recent;
    end if;
    adjusted := coalesce(prefs.override_anchor=anchor.start_date and prefs.expected_next_date is not null,false);
    expected := case when adjusted then prefs.expected_next_date else anchor.start_date+cycle_days end;
    suppressed := coalesce(prefs.override_anchor=anchor.start_date and prefs.missed_prediction_on is not null
      and (expected is null or expected<=prefs.missed_prediction_on),false)
      or exists(select 1 from public.cycle_predictions where user_id=target and anchor_start=anchor.start_date
        and start_date=expected and status='dismissed');
  end if;
  select item into plan from (
    select phases from public.cycle_phase_plans where user_id=target and cycle_start_date<=today
      and (anchor.id is null or cycle_start_date>=anchor.start_date)
    order by cycle_start_date desc limit 1
  ) p cross join lateral jsonb_array_elements(p.phases) item
  where (item->>'start_date')::date<=today and (item->>'end_date')::date>=today;

  if anchor.id is not null and today<=coalesce(anchor.end_date,today) then
    current_phase := 'menstruation'; source := 'recorded'; span_start := anchor.start_date; span_end := anchor.end_date;
  elsif plan is not null then
    current_phase := plan->>'phase'; source := 'manual'; span_start := (plan->>'start_date')::date; span_end := (plan->>'end_date')::date;
    if anchor.id is null then
      select today-cycle_start_date+1 into day_number from public.cycle_phase_plans
        where user_id=target and cycle_start_date<=today order by cycle_start_date desc limit 1;
    end if;
  elsif anchor.id is not null then
    if coalesce(prefs.auto_log_predictions,true) and total>=3 and not suppressed then
      select start_date,end_date into span_start,span_end from public.cycle_predictions
        where user_id=target and anchor_start=anchor.start_date and status='predicted' and today between start_date and end_date;
    end if;
    if span_start is not null then
      current_phase := 'menstruation'; source := 'estimate'; day_number := today-span_start+1;
    elsif not suppressed and expected>=today then
      source := 'estimate';
      if today=expected then
        current_phase := 'menstruation'; span_start := expected; span_end := expected+bleeding-1; day_number := 1;
      elsif prefs.phase_lengths is not null then
        span_start := anchor.start_date;
        foreach phase_name in array array['menstruation','follicular','ovulation','luteal'] loop
          span_end := span_start+(prefs.phase_lengths->>phase_name)::integer-1;
          if today between span_start and span_end then current_phase := phase_name; exit; end if;
          span_start := span_end+1;
        end loop;
      else
        period_end := coalesce(anchor.end_date,anchor.start_date+bleeding-1);
        ov_start := expected-coalesce(prefs.luteal_length,14)-1;
        ov_end := ov_start+2;
        if period_end<ov_start then
          if today<=period_end then current_phase := 'menstruation'; span_start := anchor.start_date; span_end := period_end;
          elsif today<ov_start then current_phase := 'follicular'; span_start := period_end+1; span_end := ov_start-1;
          elsif today<=ov_end then current_phase := 'ovulation'; span_start := ov_start; span_end := ov_end;
          else current_phase := 'luteal'; span_start := ov_end+1; span_end := expected-1;
          end if;
        end if;
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'phase', case when current_phase is not null then jsonb_build_object('name',current_phase,'source',source) end,
    'phase_dates', case when current_phase is not null and source<>'recorded' then jsonb_build_object('start',span_start,'end',span_end,'source',source) end,
    'next_period', case when expected is not null and not suppressed then jsonb_build_object('date',expected,'adjusted',adjusted,'overdue',expected<today) end,
    'cycle_day',day_number
  );
end;
$$;
revoke all on function public.cycle_current_projection(uuid,date) from public,anon,authenticated;

create function public.read_shared_cycle(p_calendar_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare owner uuid; consent public.cycle_sharing%rowtype; projection jsonb; result jsonb := '{}'::jsonb;
begin
  if not exists (
    select 1 from public.calendar_members m join public.profiles p on p.id=m.user_id
    where m.calendar_id=p_calendar_id and m.user_id=auth.uid() and p.person_key='sarim'
  ) then return result; end if;
  select p.id into owner from public.calendar_members m join public.profiles p on p.id=m.user_id
    where m.calendar_id=p_calendar_id and p.person_key='deena';
  select * into consent from public.cycle_sharing where user_id=owner;
  if consent.phase or consent.phase_dates or consent.next_period or consent.cycle_day then
    projection := public.cycle_current_projection(owner,(now() at time zone 'Asia/Kuala_Lumpur')::date);
  end if;
  if consent.phase then result := result || jsonb_build_object('phase',projection->'phase'); end if;
  if consent.phase_dates then result := result || jsonb_build_object('phase_dates',projection->'phase_dates'); end if;
  if consent.next_period then result := result || jsonb_build_object('next_period',projection->'next_period'); end if;
  if consent.cycle_day then result := result || jsonb_build_object('cycle_day',projection->'cycle_day'); end if;
  if consent.history then
    result := result || jsonb_build_object('history',(
      select coalesce(jsonb_agg(jsonb_build_object('start',start_date,'end',end_date) order by start_date desc),'[]'::jsonb)
      from public.period_entries where user_id=owner
    ));
  end if;
  return result;
end;
$$;
revoke all on function public.read_shared_cycle(uuid) from public,anon,authenticated;
grant execute on function public.read_shared_cycle(uuid) to authenticated;
commit;
