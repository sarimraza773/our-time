begin;

create table public.daily_check_ins (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day date not null check (day between date '1900-01-01' and date '2199-12-31'),
  mood text not null default '' check (length(mood)<=80),
  energy text not null default '' check (energy in ('','Very low','Low','Moderate','High','Very high')),
  note text not null default '' check (length(note)<=2000),
  comfort text[] not null default '{}' check (cardinality(comfort)<=8 and array_position(comfort,null) is null and length(array_to_string(comfort,''))<=400),
  custom_comfort text not null default '' check (length(custom_comfort)<=200),
  symptoms text[] not null default '{}' check (cardinality(symptoms)<=5 and array_position(symptoms,null) is null and length(array_to_string(symptoms,''))<=100),
  sleep text not null default '' check (sleep in ('','Poor','Fair','Good','Restful')),
  custom_symptoms text not null default '' check (length(custom_symptoms)<=200),
  primary key(user_id,day)
);
alter table public.daily_check_ins enable row level security;
revoke all on public.daily_check_ins from public,anon,authenticated;
grant select,insert,delete on public.daily_check_ins to authenticated;
grant update (mood,energy,note,comfort,custom_comfort,symptoms,sleep,custom_symptoms) on public.daily_check_ins to authenticated;
create policy check_in_owner on public.daily_check_ins for all to authenticated
  using (user_id=(select public.cycle_tracker_owner_id()))
  with check (user_id=(select public.cycle_tracker_owner_id()));

create table public.comfort_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category text not null check (category in ('down','tired','period','stressed','happy')),
  preference text not null check (length(trim(preference)) between 1 and 240),
  shared boolean not null default false,
  unique(user_id,category,preference)
);
alter table public.comfort_preferences enable row level security;
revoke all on public.comfort_preferences from public,anon,authenticated;
grant select,insert,delete on public.comfort_preferences to authenticated;
grant update (category,preference,shared) on public.comfort_preferences to authenticated;
create policy comfort_owner on public.comfort_preferences for all to authenticated
  using (user_id=(select public.cycle_tracker_owner_id()))
  with check (user_id=(select public.cycle_tracker_owner_id()));
create policy comfort_read_shared on public.comfort_preferences for select to authenticated
  using (shared and public.is_calendar_peer(user_id)
    and exists(select 1 from public.profiles where id=auth.uid() and person_key='sarim'));

create table public.memory_wall (
  id uuid primary key,
  calendar_id uuid not null references public.shared_calendars(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  source_id uuid,
  updated_at timestamptz not null default now(),
  title text not null check (length(trim(title)) between 1 and 100),
  day date not null check (day between date '1900-01-01' and date '2199-12-31'),
  location text not null default '' check (length(location)<=120),
  caption text not null default '' check (length(caption)<=180),
  description text not null default '' check (length(description)<=2400),
  frame text not null check (frame in ('rose','blue','cream')),
  sticker text not null default '' check (sticker in ('','heart','star','flower')),
  media_paths text[] not null default '{}' check (cardinality(media_paths)<=6 and array_position(media_paths,null) is null),
  foreign key (calendar_id,source_id) references public.photo_memories(calendar_id,id) on delete cascade,
  check(source_id is not null or cardinality(media_paths)>0)
);
create index memory_wall_calendar_day on public.memory_wall(calendar_id,day desc,id);
create index memory_wall_paths on public.memory_wall using gin(media_paths);

create function public.stamp_wall_edit() returns trigger
language plpgsql set search_path='' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.stamp_wall_edit() from public,anon,authenticated;
create trigger wall_edit_timestamp before update on public.memory_wall
  for each row execute function public.stamp_wall_edit();

create function public.check_wall_media() returns trigger
language plpgsql security definer set search_path='' as $$
declare photo_path text;
begin
  if (select count(distinct p) from unnest(new.media_paths) p)<>cardinality(new.media_paths)
    then raise exception 'Photos must be distinct' using errcode='23514'; end if;
  foreach photo_path in array new.media_paths loop
    if photo_path !~ ('^'||new.calendar_id||'/'||new.author_id||'/wall/'||new.id||'/[0-9a-f-]{36}[.]jpg$')
      or not exists(select 1 from storage.objects where bucket_id='our-time-memories' and name=photo_path)
      then raise exception 'Invalid memory photo' using errcode='23514'; end if;
  end loop;
  return new;
end;
$$;
revoke all on function public.check_wall_media() from public,anon,authenticated;
create trigger validate_wall_media before insert or update of media_paths on public.memory_wall
  for each row execute function public.check_wall_media();

-- Photobooth contributions keep their existing key format and cannot claim wall objects.
create function public.check_booth_media_namespace() returns trigger
language plpgsql set search_path='' as $$
begin
  if exists(select 1 from unnest(new.paths) path where split_part(path,'/',3)='wall')
    then raise exception 'Use the Memory Wall for these photos' using errcode='23514'; end if;
  return new;
end;
$$;
revoke all on function public.check_booth_media_namespace() from public,anon,authenticated;
create trigger validate_booth_namespace before insert or update of paths on public.photo_contributions
  for each row execute function public.check_booth_media_namespace();

create table public.memory_wall_favorites (
  memory_id uuid not null references public.memory_wall(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key(memory_id,user_id)
);
alter table public.memory_wall enable row level security;
alter table public.memory_wall_favorites enable row level security;
revoke all on public.memory_wall,public.memory_wall_favorites from public,anon,authenticated;
grant select,delete on public.memory_wall to authenticated;
grant insert (id,calendar_id,author_id,source_id,title,day,location,caption,description,frame,sticker,media_paths) on public.memory_wall to authenticated;
grant select,insert,delete on public.memory_wall_favorites to authenticated;
grant update (title,day,location,caption,description,frame,sticker,media_paths) on public.memory_wall to authenticated;
create policy wall_read on public.memory_wall for select to authenticated using (public.is_calendar_member(calendar_id));
create policy wall_insert on public.memory_wall for insert to authenticated
  with check (author_id=auth.uid() and public.is_calendar_member(calendar_id));
create policy wall_edit on public.memory_wall for update to authenticated
  using (author_id=auth.uid() and public.is_calendar_member(calendar_id))
  with check (author_id=auth.uid() and public.is_calendar_member(calendar_id));
create policy wall_delete on public.memory_wall for delete to authenticated
  using (author_id=auth.uid() and public.is_calendar_member(calendar_id));
create policy wall_favorite_owner on public.memory_wall_favorites for all to authenticated
  using (user_id=auth.uid() and exists(select 1 from public.memory_wall where id=memory_id))
  with check (user_id=auth.uid() and exists(select 1 from public.memory_wall where id=memory_id));

create policy wall_upload on storage.objects for insert to authenticated with check (
  bucket_id='our-time-memories' and name ~ '^[^/]+/[^/]+/wall/[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'
);
alter policy our_time_photo_upload_boundary on storage.objects with check (
  bucket_id<>'our-time-memories' or (
    split_part(name,'/',2)=auth.uid()::text and exists(
      select 1 from public.calendar_members m where m.user_id=auth.uid() and m.calendar_id::text=split_part(name,'/',1))
    and (name ~ '^[^/]+/[^/]+/[0-9a-f-]+[.]jpg$' or name ~ '^[^/]+/[^/]+/wall/[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$')
  )
);
create policy wall_download on storage.objects for select to authenticated using (
  bucket_id='our-time-memories' and exists(select 1 from public.memory_wall where media_paths @> array[name])
);
alter policy our_time_photo_read_boundary on storage.objects using (
  bucket_id<>'our-time-memories'
  or exists(select 1 from public.photo_contributions c where public.is_calendar_member(c.calendar_id) and name=any(c.paths))
  or exists(select 1 from public.memory_wall where media_paths @> array[name])
);

create table public.little_letters (
  id uuid primary key,
  calendar_id uuid not null references public.shared_calendars(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  body text not null check (length(trim(body)) between 1 and 5000),
  envelope text not null check (envelope in ('rose','navy','cream','blue')),
  seal text not null check (seal in ('heart','star','flower')),
  sticker text not null default '' check (sticker in ('','heart','star','flower')),
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  check(sender_id<>recipient_id)
);
create index letters_calendar_sent on public.little_letters(calendar_id,sent_at desc,id);
create table public.little_letter_favorites (
  letter_id uuid not null references public.little_letters(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key(letter_id,user_id)
);
alter table public.little_letters enable row level security;
alter table public.little_letter_favorites enable row level security;
revoke all on public.little_letters,public.little_letter_favorites from public,anon,authenticated;
grant select,delete on public.little_letters to authenticated;
grant insert (id,calendar_id,recipient_id,title,body,envelope,seal,sticker) on public.little_letters to authenticated;
grant update (title,body,envelope,seal,sticker) on public.little_letters to authenticated;
grant select,insert,delete on public.little_letter_favorites to authenticated;
create policy letters_participants on public.little_letters for select to authenticated
  using (auth.uid() in (sender_id,recipient_id) and public.is_calendar_member(calendar_id));
create policy letters_send on public.little_letters for insert to authenticated
  with check (sender_id=auth.uid() and public.is_calendar_member(calendar_id) and exists(
    select 1 from public.calendar_members m
    where m.calendar_id=little_letters.calendar_id and m.user_id=recipient_id
  ));
create policy letters_sender_edit on public.little_letters for update to authenticated
  using (sender_id=auth.uid() and read_at is null and public.is_calendar_member(calendar_id))
  with check (sender_id=auth.uid() and read_at is null and public.is_calendar_member(calendar_id));
create policy letters_sender_delete on public.little_letters for delete to authenticated
  using (sender_id=auth.uid() and read_at is null and public.is_calendar_member(calendar_id));
create policy letters_favorite_owner on public.little_letter_favorites for all to authenticated
  using (user_id=auth.uid() and exists(select 1 from public.little_letters where id=letter_id))
  with check (user_id=auth.uid() and exists(select 1 from public.little_letters where id=letter_id));

create function public.open_little_letter(p_id uuid) returns public.little_letters
language plpgsql security definer set search_path='' as $$
declare opened public.little_letters;
begin
  update public.little_letters set read_at=coalesce(read_at,now())
  where id=p_id and recipient_id=auth.uid() and public.is_calendar_member(calendar_id)
  returning * into opened;
  if not found then raise exception 'Letter unavailable' using errcode='42501'; end if;
  return opened;
end;
$$;
revoke all on function public.open_little_letter(uuid) from public,anon,authenticated;
grant execute on function public.open_little_letter(uuid) to authenticated;
commit;
