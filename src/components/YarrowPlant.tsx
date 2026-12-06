import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { YarrowArtwork } from './YarrowArtwork';
import './YarrowPlant.css';

const flowerColors = [
  { id: 'white', name: 'Classic white', hex: '#fff9ee' },
  { id: 'ivory', name: 'Ivory', hex: '#f7ecd8' },
  { id: 'cream', name: 'Cream', hex: '#efdfb5' },
  { id: 'pale-yellow', name: 'Pale yellow', hex: '#f0dfa0' },
  { id: 'golden-yellow', name: 'Golden yellow', hex: '#e6ba55' },
  { id: 'peach', name: 'Peach', hex: '#efb186' },
  { id: 'apricot', name: 'Apricot', hex: '#e8a36d' },
  { id: 'coral', name: 'Coral', hex: '#d97b65' },
  { id: 'salmon', name: 'Salmon pink', hex: '#e08e82' },
  { id: 'blush', name: 'Blush pink', hex: '#dc8995' },
  { id: 'rose', name: 'Rose pink', hex: '#ca7085' },
  { id: 'deep-pink', name: 'Deep pink', hex: '#b95775' },
  { id: 'raspberry', name: 'Raspberry red', hex: '#b84a61' },
  { id: 'brick', name: 'Brick red', hex: '#a95348' },
  { id: 'burgundy', name: 'Burgundy', hex: '#873d56' },
];
const defaultColor = flowerColors.find(color => color.id === 'blush')!;
const defaultName = 'My Little Yarrow';
const messages = [
  'Watered with love ♡',
  'A little love goes a long way.',
  'Your Yarrow is blooming beautifully.',
  'A little care, a little growth.',
  'Growing with you ♡',
];

function readPreference(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Controls still work for the current session when storage is unavailable.
  }
}

export function YarrowPlant({ userId, localDate }: { userId: string; localDate: string }) {
  const wateringKey = `our-time:yarrow:${userId}:watered-on`;
  const colorKey = `our-time:yarrow:${userId}:flower-color`;
  const nameKey = `our-time:yarrow:${userId}:name`;
  const popoverId = useId();
  const paletteId = useId();
  const nameFormId = useId();
  const scene = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const [wateredOn, setWateredOn] = useState(() => readPreference(wateringKey));
  const lastWatered = useRef(wateredOn);
  const [colorId, setColorId] = useState(() => readPreference(colorKey));
  const [plantName, setPlantName] = useState(() => readPreference(nameKey) || defaultName);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [rewardDate, setRewardDate] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const watered = wateredOn === localDate;
  const celebrating = watered && rewardDate === localDate;
  const color = flowerColors.find(option => option.id === colorId) ?? defaultColor;
  const messageIndex = Math.floor(Date.parse(localDate + 'T00:00:00Z') / 86_400_000) % messages.length;

  useEffect(() => {
    const syncPreferences = (event: StorageEvent) => {
      if (event.key === wateringKey || event.key === null) {
        lastWatered.current = event.newValue;
        setWateredOn(event.newValue);
      }
      if (event.key === colorKey || event.key === null) setColorId(event.newValue);
      if (event.key === nameKey || event.key === null) setPlantName(event.newValue || defaultName);
    };
    window.addEventListener('storage', syncPreferences);
    return () => window.removeEventListener('storage', syncPreferences);
  }, [wateringKey, colorKey, nameKey]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !scene.current?.contains(event.target)) {
        setOpen(false);
        setShowColors(false);
        setNameDraft(null);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useEffect(() => {
    if (!celebrating) return;
    const timeout = window.setTimeout(() => setRewardDate(null), 4100);
    return () => window.clearTimeout(timeout);
  }, [celebrating]);

  function closeControls(restoreFocus = false) {
    setOpen(false);
    setShowColors(false);
    setNameDraft(null);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }

  function finishRenaming() {
    setNameDraft(null);
    renameButton.current?.focus({ preventScroll: true });
  }

  function water() {
    if (lastWatered.current === localDate) return;
    const alreadySaved = readPreference(wateringKey) === localDate;
    lastWatered.current = localDate;
    setWateredOn(localDate);
    if (alreadySaved) return;
    savePreference(wateringKey, localDate);
    setRewardDate(localDate);
  }

  function chooseColor(id: string) {
    setColorId(id);
    savePreference(colorKey, id);
  }

  return <aside ref={scene} className="yarrow-scene" aria-label="Yarrow plant" data-watered={watered}
    data-celebrating={celebrating} data-open={open}
    style={{ '--yarrow-petal': color.hex } as CSSProperties}
    onKeyDown={event => {
      if (!open || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (nameDraft !== null) finishRenaming();
      else closeControls(true);
    }}>
    <button type="button" ref={trigger} className="yarrow-trigger" aria-label={plantName} aria-expanded={open}
      aria-controls={open ? popoverId : undefined}
      onClick={() => {
        if (open) closeControls();
        else {
          setOpen(true);
          trigger.current?.focus({ preventScroll: true });
        }
      }}>
      <YarrowArtwork playing={celebrating} />
    </button>
    {open && <section className="yarrow-popover" id={popoverId} aria-label="Yarrow care">
      <header>
        <div>
          <h2>{plantName} <span aria-hidden="true">♡</span></h2>
          <button type="button" className="yarrow-rename" ref={renameButton} aria-expanded={nameDraft !== null}
            aria-controls={nameDraft !== null ? nameFormId : undefined}
            onClick={() => setNameDraft(current => current === null ? plantName : null)}>Rename</button>
        </div>
        <button type="button" className="yarrow-close" aria-label="Close Yarrow controls" onClick={() => closeControls(true)}>×</button>
      </header>
      {nameDraft !== null && <form className="yarrow-name-form" id={nameFormId} onSubmit={event => {
        event.preventDefault();
        const name = nameDraft.trim();
        if (!name) return;
        setPlantName(name);
        savePreference(nameKey, name);
        finishRenaming();
      }}>
        <label>Plant name
          <input type="text" value={nameDraft} onChange={event => setNameDraft(event.target.value)} maxLength={48} autoFocus />
        </label>
        <div className="yarrow-actions">
          <button type="submit" disabled={!nameDraft.trim()}>Save name</button>
          <button type="button" onClick={finishRenaming}>Cancel</button>
        </div>
      </form>}
      <p>{watered ? 'Watered today ♡' : 'Ready for a little water'}</p>
      <p>Flower color <strong>{color.name}</strong></p>
      <div className="yarrow-actions">
        <button type="button" aria-disabled={watered} onClick={water}>Water Plant</button>
        <button type="button" aria-expanded={showColors} aria-controls={showColors ? paletteId : undefined}
          onClick={() => setShowColors(value => !value)}>Change Flower Color</button>
      </div>
      {showColors && <fieldset className="yarrow-swatches" id={paletteId}>
        <legend className="sr-only">Yarrow flower colors</legend>
        {flowerColors.map(option => <label key={option.id} className="yarrow-swatch">
          <input type="radio" name={paletteId} value={option.id} checked={option.id === color.id}
            onChange={() => chooseColor(option.id)} />
          <span className="yarrow-swatch-chip" aria-hidden="true" style={{ backgroundColor: option.hex }} />
          <span>{option.name}</span>
        </label>)}
      </fieldset>}
    </section>}
    <div className="yarrow-confirmation" role="status">
      {celebrating && <span>{messages[messageIndex] ?? messages[0]}</span>}
    </div>
  </aside>;
}
