import { describe, expect, it } from 'vitest';
import { gesture, supportIdeas, type ComfortPreference } from './relationship';

const preference = (category: ComfortPreference['category'], preference: string, shared: boolean): ComfortPreference => ({
  id: category, user_id: 'synthetic-owner', category, preference, shared,
});

describe('relationship suggestions', () => {
  const choices = [
    preference('tired', 'I appreciate a cup of tea.', true),
    preference('period', 'I like quiet company.', true),
    preference('stressed', 'This must stay private.', false),
  ];
  it('uses real shared preferences first and never includes private rows', () => {
    const ideas = supportIdeas(choices, 'menstruation');
    expect(ideas[0].text).toBe('I like quiet company.');
    expect(ideas[1].text).toBe('I appreciate a cup of tea.');
    expect(ideas.some(idea => idea.text.includes('must stay private'))).toBe(false);
  });
  it('does not infer phase and offers health-independent ideas without sharing', () => {
    const ideas = supportIdeas([choices[2]]);
    expect(new Set(ideas.map(idea => idea.category))).toEqual(new Set(['Little ways to connect']));
    expect(ideas.length).toBeGreaterThan(1);
  });
  it('rotates today’s gesture through shared preferences and then general suggestions', () => {
    const day = '2026-12-05';
    expect(gesture(day, 0, choices)).toMatch(/Deena shared/);
    expect(gesture(day, 0, choices)).not.toBe(gesture(day, 1, choices));
    expect(gesture(day, 2, choices)).not.toMatch(/Deena shared|must stay private/);
    expect(gesture(day, 0, [])).toBe(gesture(day, 0, [choices[2]]));
  });
});

