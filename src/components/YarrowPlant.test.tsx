// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { YarrowPlant } from './YarrowPlant';

const userId = 'fixture-user';
const localDate = '2026-12-05';
const waterKey = 'our-time:yarrow:fixture-user:watered-on';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

function openPlant() {
  fireEvent.click(screen.getByRole('button', { name: 'My Little Yarrow' }));
}

it('records only one watering, restores it after refresh, and resets on the next local date', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const view = render(<YarrowPlant userId={userId} localDate={localDate} />);
  openPlant();
  const water = screen.getByRole('button', { name: 'Water Plant' });
  fireEvent.click(water);
  fireEvent.click(water);

  expect(water.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByText('Watered today ♡')).toBeDefined();
  expect(screen.getByRole('status').textContent).toBeTruthy();
  expect(view.container.querySelector('.yarrow-heart')).not.toBeNull();
  expect(write.mock.calls).toEqual([[waterKey, localDate]]);
  view.unmount();

  const refreshed = render(<YarrowPlant userId={userId} localDate={localDate} />);
  openPlant();
  expect(screen.getByRole('button', { name: 'Water Plant' }).getAttribute('aria-disabled')).toBe('true');
  expect(refreshed.container.querySelector('.yarrow-heart')).toBeNull();

  refreshed.rerender(<YarrowPlant userId={userId} localDate="2026-12-06" />);
  expect(screen.getByRole('button', { name: 'Water Plant' }).getAttribute('aria-disabled')).toBe('false');
});

it('keeps an existing watering date and saves a flower color independently', () => {
  localStorage.setItem(waterKey, localDate);
  const view = render(<YarrowPlant userId={userId} localDate={localDate} />);
  openPlant();
  fireEvent.click(screen.getByRole('button', { name: 'Change Flower Color' }));
  const swatches = screen.getAllByRole<HTMLInputElement>('radio');
  expect(swatches).toHaveLength(15);
  for (const swatch of swatches) {
    fireEvent.click(swatch);
    expect(swatch.checked).toBe(true);
    expect(localStorage.getItem('our-time:yarrow:fixture-user:flower-color')).toBe(swatch.value);
    expect(localStorage.getItem(waterKey)).toBe(localDate);
  }
  view.unmount();

  render(<YarrowPlant userId={userId} localDate={localDate} />);
  openPlant();
  expect(screen.getByText('Watered today ♡')).toBeDefined();
  expect(screen.getByText('Burgundy')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Change Flower Color' }));
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Burgundy' }).checked).toBe(true);
});

it('renames the plant, preserves care preferences, and restores its name after remount', () => {
  localStorage.setItem(waterKey, localDate);
  const view = render(<YarrowPlant userId={userId} localDate={localDate} />);
  openPlant();
  const rename = screen.getByRole('button', { name: 'Rename' });
  fireEvent.click(rename);
  const input = screen.getByRole('textbox', { name: 'Plant name' });
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: '  ' } });
  const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save name' });
  expect(save.disabled).toBe(true);
  fireEvent.change(input, { target: { value: '  Clover  ' } });
  fireEvent.click(save);
  expect(screen.getByRole('heading', { name: 'Clover' })).toBeDefined();
  expect(document.activeElement).toBe(rename);
  expect(screen.getByText('Watered today ♡')).toBeDefined();

  fireEvent.click(rename);
  const draft = screen.getByRole('textbox', { name: 'Plant name' });
  fireEvent.change(draft, { target: { value: 'Unsaved name' } });
  fireEvent.keyDown(draft, { key: 'Escape' });
  expect(screen.getByRole('heading', { name: 'Clover' })).toBeDefined();
  expect(screen.queryByRole('textbox', { name: 'Plant name' })).toBeNull();
  view.unmount();

  render(<YarrowPlant userId={userId} localDate={localDate} />);
  fireEvent.click(screen.getByRole('button', { name: 'Clover' }));
  expect(screen.getByRole('heading', { name: 'Clover' })).toBeDefined();
});

it('dismisses the controls via Escape, the close button, and an outside click', () => {
  render(<YarrowPlant userId={userId} localDate={localDate} />);
  const plant = screen.getByRole('button', { name: 'My Little Yarrow' });
  openPlant();
  const palette = screen.getByRole('button', { name: 'Change Flower Color' });
  palette.focus();
  fireEvent.keyDown(palette, { key: 'Escape' });
  expect(screen.queryByRole('region', { name: 'Yarrow care' })).toBeNull();
  expect(document.activeElement).toBe(plant);

  openPlant();
  fireEvent.click(screen.getByRole('button', { name: 'Close Yarrow controls' }));
  expect(plant.getAttribute('aria-expanded')).toBe('false');
  openPlant();
  fireEvent.pointerDown(document.body);
  expect(plant.getAttribute('aria-expanded')).toBe('false');
});
