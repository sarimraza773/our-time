import type { Phase } from './period';

export const moods = ['Happy', 'Calm', 'Tired', 'Stressed', 'Sad', 'Anxious', 'Excited'];
export const energyLevels = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
export const comfortChoices = ['Some alone time', 'A little encouragement', 'A hug', 'Quality time', 'Something comforting', 'Help with something', 'A chance to talk', 'Just a peaceful day'];
export const symptomChoices = ['Cramps', 'Headache', 'Fatigue', 'Bloating'];
export const sleepChoices = ['Poor', 'Fair', 'Good', 'Restful'];
export const newCheckIn = () => ({
  mood: '', energy: '', note: '', comfort: [] as string[], custom_comfort: '',
  symptoms: [] as string[], sleep: '', custom_symptoms: '',
});
export type CheckInContent = ReturnType<typeof newCheckIn>;
export type CheckIn = CheckInContent & { user_id: string; day: string };

export const comfortGroups = {
  down: { title: 'When I’m Feeling Down', examples: ['I like reassuring messages.', 'I appreciate hugs.', 'I prefer some alone time.', 'I want someone to listen.', 'I appreciate a small comforting gesture.'] },
  tired: { title: 'When I’m Tired', examples: ['I prefer rest.', 'I appreciate help with tasks.', 'I like quiet company.', 'I appreciate thoughtful check-ins.'] },
  period: { title: 'When I’m On My Period', examples: ['I appreciate warm drinks.', 'I like having a heating pad available.', 'I may want extra rest.', 'I appreciate help with chores.', 'I prefer being asked what I need.'] },
  stressed: { title: 'When I’m Stressed', examples: ['I like encouragement.', 'I prefer practical assistance.', 'I want time to talk.', 'I prefer fewer plans.'] },
  happy: { title: 'Things That Make Me Happy', examples: [] },
} as const;
export type ComfortCategory = keyof typeof comfortGroups;
export type ComfortContent = { category: ComfortCategory; preference: string; shared: boolean };
export type ComfortPreference = ComfortContent & { id: string; user_id: string };

export const cyclePermissions = {
  phase: 'Current phase',
  next_period: 'Predicted next period',
  phase_dates: 'Estimated phase dates',
  cycle_day: 'Current cycle day',
  history: 'Recorded period dates',
};
export type CyclePermissions = Record<keyof typeof cyclePermissions, boolean>;
export const privateCycle: CyclePermissions = { phase: false, next_period: false, phase_dates: false, cycle_day: false, history: false };
export type SharedCycle = {
  phase?: { name: Phase; source: 'recorded' | 'manual' | 'estimate' } | null;
  next_period?: { date: string; adjusted: boolean; overdue: boolean } | null;
  phase_dates?: { start: string; end: string; source: 'manual' | 'estimate' } | null;
  cycle_day?: number | null;
  history?: { start: string; end: string | null }[];
};

export const frames = { rose: 'Rose ribbon', blue: 'Blue skies', cream: 'Vintage cream' };
export const stickers = { '': 'None', heart: 'Heart', star: 'Star', flower: 'Flower' };
export const emblems = { '': '', heart: '♥', star: '✦', flower: '✿' };
export type Sticker = keyof typeof stickers;
export type WallContent = {
  title: string; day: string; location: string; caption: string; description: string;
  frame: keyof typeof frames; sticker: Sticker;
};
export type WallMemory = WallContent & {
  id: string; calendar_id: string; author_id: string; source_id: string | null; media_paths: string[]; updated_at: string;
};
export const envelopes = { rose: 'Blush pink', navy: 'Midnight navy', cream: 'Warm cream', blue: 'Pale blue' };
export type LetterContent = { title: string; body: string; envelope: keyof typeof envelopes; seal: Exclude<Sticker, ''>; sticker: Sticker };
export type Letter = LetterContent & {
  id: string; calendar_id: string; sender_id: string; recipient_id: string; sent_at: string; read_at: string | null;
};

const general = [
  'Leave a thoughtful note for later.', 'Ask about the best part of their day.', 'Write a Little Letter.',
  'Add a favorite photo to the Memory Wall.', 'Suggest a date you would both enjoy.',
  'Give a specific, sincere compliment.', 'Share a memory that still makes you smile.',
];
const phaseIdeas: Record<Phase, string[]> = {
  menstruation: ['Ask whether a warm drink would sound nice.', 'Offer to take care of a chore or ask if she would like company.'],
  follicular: ['Ask whether she would enjoy planning something together.', 'Tell her about a recent accomplishment you admired.'],
  ovulation: ['Make time for a meaningful conversation if she would enjoy it.', 'Ask what kind of time together would feel good today.'],
  luteal: ['Ask how her day has been and whether practical help would be welcome.', 'Offer a quiet activity or let her choose how to spend the evening.'],
};

export function supportIdeas(preferences: ComfortPreference[], phase?: Phase) {
  const shared = preferences.filter(item => item.shared);
  const ordered = [...shared].sort((a, b) => {
    if (phase !== 'menstruation') return 0;
    return Number(b.category === 'period') - Number(a.category === 'period');
  });
  return [
    ...ordered.map(item => ({ text: item.preference, category: comfortGroups[item.category].title })),
    ...(phase ? phaseIdeas[phase] : []).map(text => ({ text, category: 'Ideas to offer' })),
    ...general.map(text => ({ text, category: 'Little ways to connect' })),
  ];
}

export function dailyIndex(day: string, count: number) {
  if (count === 0) return 0;
  return Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000) % count;
}

export function gesture(day: string, offset: number, preferences: ComfortPreference[]) {
  const shared = preferences.filter(item => item.shared);
  if (offset < shared.length) {
    const item = shared[(dailyIndex(day, shared.length) + offset) % shared.length];
    return `Deena shared “${item.preference}” Ask whether that would feel good today.`;
  }
  return general[(dailyIndex(day, general.length) + offset - shared.length) % general.length];
}

