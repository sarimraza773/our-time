import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database';
import type { CheckInContent, ComfortContent, CyclePermissions, LetterContent, SharedCycle, WallContent, WallMemory } from '../lib/relationship';
import { canvasBlob, loadImage } from '../lib/photobooth';

const photoBucket = 'our-time-memories';

function check(error: { code?: string } | null) {
  if (!error) return;
  if (['42P01', 'PGRST202', 'PGRST205'].includes(error.code ?? '')) throw new Error('This feature needs the latest Our Time database update.');
  if (error.code === '23505') throw new Error('This item is already saved. Refresh and try again.');
  if (error.code === '42501') throw new Error('This action is unavailable for this account.');
  throw new Error('Our Time could not complete that request. Check your connection and try again.');
}

function requireChange(data: unknown) {
  if (!data) throw new Error('This item changed or is no longer available. Refresh and try again.');
}

export function createRelationshipRepository(client: SupabaseClient<Database>, calendar: string, user: string) {
  return {
    async checkIns(month: string, nextMonth: string) {
      const { data, error } = await client.from('daily_check_ins').select('*').gte('day', month).lt('day', nextMonth).order('day', { ascending: false });
      check(error); return data ?? [];
    },
    async saveCheckIn(day: string, entry: CheckInContent, existing: boolean) {
      if (existing) {
        const { data, error } = await client.from('daily_check_ins').update(entry).eq('day', day).select('day').maybeSingle();
        check(error); requireChange(data);
      } else {
        const { error } = await client.from('daily_check_ins').insert({ day, ...entry });
        check(error);
      }
    },
    async deleteCheckIn(day: string) {
      const { data, error } = await client.from('daily_check_ins').delete().eq('day', day).select('day').maybeSingle();
      check(error); requireChange(data);
    },
    async preferences() {
      const { data, error } = await client.from('comfort_preferences').select('*').order('id');
      check(error); return data ?? [];
    },
    async savePreference(content: ComfortContent, id?: string) {
      if (id) {
        const { data, error } = await client.from('comfort_preferences').update(content).eq('id', id).select('id').maybeSingle();
        check(error); requireChange(data);
      } else {
        const { error } = await client.from('comfort_preferences').insert(content);
        check(error);
      }
    },
    async deletePreference(id: string) {
      const { data, error } = await client.from('comfort_preferences').delete().eq('id', id).select('id').maybeSingle();
      check(error); requireChange(data);
    },
    async cyclePermissions() {
      const { data, error } = await client.from('cycle_sharing').select('phase,next_period,phase_dates,cycle_day,history').maybeSingle();
      check(error); return data;
    },
    async saveCyclePermissions(permissions: CyclePermissions, existing: boolean) {
      if (existing) {
        const { data, error } = await client.from('cycle_sharing').update(permissions).eq('user_id', user).select('user_id').maybeSingle();
        check(error); requireChange(data);
      } else {
        const { error } = await client.from('cycle_sharing').insert(permissions);
        check(error);
      }
    },
    async sharedCycle(): Promise<SharedCycle> {
      const { data, error } = await client.rpc('read_shared_cycle', { p_calendar_id: calendar });
      check(error); return (data ?? {}) as SharedCycle;
    },
    async wall(page = 0) {
      const start = page * 24;
      const [items, favorites] = await Promise.all([
        client.from('memory_wall').select('*').eq('calendar_id', calendar).order('day', { ascending: false }).order('id').range(start, start + 24),
        client.from('memory_wall_favorites').select('memory_id'),
      ]);
      check(items.error); check(favorites.error);
      return { items: (items.data ?? []).slice(0, 24), more: (items.data?.length ?? 0) > 24, favorites: new Set(favorites.data?.map(row => row.memory_id)) };
    },
    async favoriteMemoryPreview() {
      const choice = await client.from('memory_wall_favorites').select('memory_id').order('memory_id').limit(1).maybeSingle();
      check(choice.error);
      if (!choice.data) return null;
      const result = await client.from('memory_wall').select('*').eq('calendar_id', calendar).eq('id', choice.data.memory_id).maybeSingle();
      check(result.error); return result.data;
    },
    async memoryOfDay(day: string) {
      const { count, error } = await client.from('memory_wall').select('id', { count: 'exact', head: true }).eq('calendar_id', calendar);
      check(error);
      if (!count) return null;
      const offset = Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000) % count;
      const result = await client.from('memory_wall').select('*').eq('calendar_id', calendar).order('day', { ascending: false }).order('id').range(offset, offset).maybeSingle();
      check(result.error); return result.data;
    },
    async wallPhotos(memory: WallMemory, coverOnly: boolean, signal: AbortSignal) {
      const paths = [...memory.media_paths];
      if (memory.source_id && (!coverOnly || !paths.length)) {
        const { data, error } = await client.from('photo_contributions').select('paths').eq('calendar_id', calendar).eq('memory_id', memory.source_id).order('person_key').abortSignal(signal);
        check(error); paths.push(...(data ?? []).flatMap(row => row.paths));
      }
      return Promise.all(paths.slice(0, coverOnly ? 1 : undefined).map(async path => {
        const { data, error } = await client.storage.from(photoBucket).download(path);
        if (signal.aborted) throw new Error('Photo request cancelled.');
        if (error || !data) throw new Error('A private photo is unavailable.');
        return data;
      }));
    },
    async saveMemory(content: WallContent, options: { id: string; user: string; source: string | null; keep: string[]; files: File[]; original?: WallMemory }) {
      const { id, user, source, keep, files, original } = options;
      if (files.length + keep.length > 6) throw new Error('Choose up to six uploaded photos.');
      if (!source && !keep.length && !files.length) throw new Error('Choose at least one photo.');
      const prepared = await Promise.all(files.map(async file => {
        if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) throw new Error('Choose image files under 20 MB.');
        const url = URL.createObjectURL(file);
        try {
          const image = await loadImage(url);
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Photo preparation is unavailable.');
          context.fillStyle = '#fff';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          return await canvasBlob(canvas, 'image/jpeg');
        }
        catch { throw new Error('This image could not be opened. Try a JPEG or PNG.'); }
        finally { URL.revokeObjectURL(url); }
      }));
      const paths = [...keep];
      for (const photo of prepared) {
        const path = `${calendar}/${user}/wall/${id}/${crypto.randomUUID()}.jpg`;
        const { error } = await client.storage.from(photoBucket).upload(path, photo, { contentType: 'image/jpeg', upsert: false, cacheControl: '0' });
        if (error) throw new Error('The photo could not be uploaded privately. Try again.');
        paths.push(path);
      }
      if (original) {
        const { data, error } = await client.from('memory_wall').update({ ...content, media_paths: paths }).eq('id', id).eq('updated_at', original.updated_at).select('id').maybeSingle();
        check(error); requireChange(data);
      } else {
        const { error } = await client.from('memory_wall').insert({ ...content, id, calendar_id: calendar, source_id: source, media_paths: paths });
        check(error);
      }
    },
    async deleteMemory(memory: WallMemory) {
      const { data, error } = await client.from('memory_wall').delete().eq('id', memory.id).eq('updated_at', memory.updated_at).select('id').maybeSingle();
      check(error); requireChange(data);
    },
    async favoriteMemory(id: string, currentlyFavorite: boolean) {
      const { error } = currentlyFavorite
        ? await client.from('memory_wall_favorites').delete().eq('memory_id', id)
        : await client.from('memory_wall_favorites').insert({ memory_id: id });
      check(error);
    },
    async letters(user: string, folder: 'inbox' | 'sent' | 'favorites', query: string, page: number) {
      const start = page * 24;
      const favorites = await client.from('little_letter_favorites').select('letter_id');
      check(favorites.error);
      const ids = new Set(favorites.data?.map(row => row.letter_id));
      if (folder === 'favorites' && !ids.size) return { items: [], favorites: ids, more: false };
      let records = client.from('little_letters').select('*').eq('calendar_id', calendar).order('sent_at', { ascending: false }).order('id').range(start, start + 24);
      if (folder === 'favorites') records = records.in('id', [...ids]);
      else records = records.eq(folder === 'inbox' ? 'recipient_id' : 'sender_id', user);
      if (query) records = records.ilike('title', '%' + query.replace(/[\\%_]/g, '\\$&').replace(/\*/g, '') + '%');
      const { data, error } = await records;
      check(error); return { items: (data ?? []).slice(0, 24), favorites: ids, more: (data?.length ?? 0) > 24 };
    },
    async unreadCount(user: string) {
      const { count, error } = await client.from('little_letters').select('id', { count: 'exact', head: true }).eq('calendar_id', calendar).eq('recipient_id', user).is('read_at', null);
      check(error); return count ?? 0;
    },
    async saveLetter(content: LetterContent, id: string, recipient: string, editing = false) {
      if (editing) {
        const { data, error } = await client.from('little_letters').update(content).eq('id', id).select('id').maybeSingle();
        check(error); requireChange(data);
      } else {
        const { error } = await client.from('little_letters').insert({ ...content, id, calendar_id: calendar, recipient_id: recipient });
        check(error);
      }
    },
    async openLetter(id: string) {
      const { data, error } = await client.rpc('open_little_letter', { p_id: id });
      check(error); requireChange(data); return data!;
    },
    async deleteLetter(id: string) {
      const { data, error } = await client.from('little_letters').delete().eq('id', id).select('id').maybeSingle();
      check(error); requireChange(data);
    },
    async favoriteLetter(id: string, currentlyFavorite: boolean) {
      const { error } = currentlyFavorite
        ? await client.from('little_letter_favorites').delete().eq('letter_id', id)
        : await client.from('little_letter_favorites').insert({ letter_id: id });
      check(error);
    },
  };
}
export type RelationshipRepository = ReturnType<typeof createRelationshipRepository>;

