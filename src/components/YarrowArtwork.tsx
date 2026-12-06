import { useId, type CSSProperties } from 'react';

const florets = [
  [-14, -2, 3.1], [-11, -6, 3], [-7, -7, 3.1], [-3, -9, 3], [2, -8, 3.4], [7, -8, 3], [11, -5, 3.1], [15, -2, 3.3],
  [-11, 1, 3.2], [-7, -2, 3.1], [-3, -4, 3.2], [2, -4, 3.2], [7, -3, 3.4], [11, 0, 3.4], [-6, 3, 3], [-1, 1, 3.3], [4, 2, 3.2],
];

const stems = [
  { x: 38, y: 59, scale: .91, curve: 'M84 132Q65 80 38 63', duration: '12s', delay: '-5s' },
  { x: 61, y: 37, scale: .86, curve: 'M84 132Q67 85 61 41', duration: '15s', delay: '-9s' },
  { x: 87, y: 26, scale: 1.07, curve: 'M84 132Q95 90 87 30', duration: '17s', delay: '-3s' },
  { x: 119, y: 47, scale: .95, curve: 'M84 132Q96 83 119 51', duration: '13s', delay: '-7s' },
  { x: 133, y: 72, scale: .82, curve: 'M84 132Q102 94 133 76', duration: '11s', delay: '-2s' },
];

function Fern({ transform }: { transform: string }) {
  return <g transform={transform}>
    <path d="M1 1Q8-12 30-18" fill="none" stroke="#58714c" strokeWidth=".9" />
    <path d="M6-5q-3-5 0-9 3 3 1 8m3-3q-3-6 1-9 3 2 1 8m4-3q-2-5 2-8 3 2 0 7m4-2q0-4 6-6-1 4-4 5m-17 11q6-2 11 0-6 3-12 2m6-6q6-2 11 0-4 3-12 2m7-6q6-2 10-1-3 3-11 3m7-5q5-2 10-2-3 4-11 4" fill="#809767" />
    <path d="m11-10 1-4m3 2 4-2m2-3 3-2M7-5l4-1m2-3 4-1m2-3 4-1" stroke="#a2ac77" strokeWidth=".5" />
  </g>;
}

export function YarrowArtwork({ playing }: { playing: boolean }) {
  const glaze = useId();
  return <svg className="yarrow-plant" viewBox="0 0 170 179" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={glaze} x1="0%" y1="20%" x2="100%" y2="70%">
        <stop stopColor="#ba7b78" /><stop offset=".25" stopColor="#e4a7a0" /><stop offset=".54" stopColor="#eed0b9" />
        <stop offset=".76" stopColor="#d69690" /><stop offset="1" stopColor="#ac6f6e" />
      </linearGradient>
    </defs>
    <ellipse cx="85" cy="167" rx="37" ry="5" fill="#725446" opacity=".22" />
    <g className="yarrow-canopy">
      <g className="yarrow-growth">
        {stems.map(({ x, y, scale, curve, duration, delay }) => <g key={x} className="yarrow-stem" style={{ '--sway-time': duration, '--sway-delay': delay } as CSSProperties}>
          <path d={curve} fill="none" stroke="#5a764c" strokeWidth="1.65" strokeLinecap="round" />
          <g transform={`translate(${x} ${y}) scale(${scale})`}>
            <g className="yarrow-bloom">
              <path d="M0 7-13-1M0 7-5-2M0 7V-3M0 7 7-2M0 7 13-1" fill="none" stroke="#687c52" strokeWidth="1.2" />
              <path className="yarrow-flower-shadow" d="M-16-4q7-10 16-6 13-2 17 8-4 9-17 8-11 1-16-6z" />
              {florets.map(([cx, cy, r], index) => <g key={cx + ':' + cy}>
                <circle className={index < 8 ? 'yarrow-flower-light' : 'yarrow-flower-base'} cx={cx} cy={cy} r={r} />
                <circle cx={cx + .3} cy={cy + .3} r=".8" fill="#906135" opacity=".74" />
              </g>)}
            </g>
          </g>
        </g>)}
        <g className="yarrow-leaves">
          <Fern transform="translate(87 126) rotate(-29) scale(-1.26 1.24)" />
          <Fern transform="translate(80 120) rotate(12) scale(1.26 1.3)" />
          <Fern transform="translate(74 110) rotate(-20) scale(-1.24 1.2)" />
          <Fern transform="translate(91 108) rotate(-7) scale(1.13)" />
          <Fern transform="translate(71 94) rotate(-20) scale(-1.06 1)" />
          <Fern transform="translate(85 95) rotate(-33) scale(.93)" />
          <Fern transform="translate(84 79) rotate(-24) scale(-.8 .91)" />
          <Fern transform="translate(105 86) rotate(-16) scale(.85)" />
          <Fern transform="translate(100 78) rotate(12) scale(-.7 .74)" />
        </g>
      </g>
    </g>
    <path d="M53 134h64l-7 20q-3 12-25 12t-25-12Z" fill={`url(#${glaze})`} stroke="#9a6870" strokeWidth="1.2" />
    <path d="M62 145q1 10 8 15m-2-14q2 9 7 13m33-12q-1 8-6 11" fill="none" stroke="#fff0d9" strokeWidth="1.1" opacity=".55" />
    <path d="M85 155c-10-6-8-11-4-11 2 0 3 1 4 3 1-2 2-3 4-3 4 0 6 5-4 11Z" fill="#f9e6ce" stroke="#ac676d" strokeWidth=".65" />
    <path d="M73 151l-2-3m26 3 2-3" stroke="#f5ded0" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M52 130q33 9 66 0v7q-31 11-66 0Z" fill="#e5af9d" stroke="#a86e71" />
    <ellipse cx="85" cy="130" rx="33" ry="6" fill="#ad776a" stroke="#f3c6b1" strokeWidth="1.6" />
    <ellipse className="yarrow-soil" cx="85" cy="130" rx="29" ry="4" />
    <path d="M82 131q3-3 5-5m-3 5-2-5" fill="none" stroke="#67754b" strokeWidth="1.4" />
    {playing && <g className="yarrow-reward">
      <g className="yarrow-can">
        <path d="M151 103q15-9 15 3 0 8-11 12" fill="none" stroke="#a47250" strokeWidth="2.9" />
        <path d="m139 113-15-7-6-6-4 4 10 8 12 9" fill="#bc9767" stroke="#99734f" strokeWidth="1.2" />
        <path d="m112 101 6-4 5 5-8 5z" fill="#d2b480" stroke="#99734f" />
        <path d="M134 103h21l3 15q-3 7-12 7-11 0-14-5Z" fill="#c5a274" stroke="#99734f" />
        <ellipse cx="144" cy="103" rx="11" ry="3" fill="#e6c68e" stroke="#99734f" />
        <path d="M137 110q-2 8 2 10" fill="none" stroke="#f1d6a7" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      {[0, 1, 2, 3, 4, 5].map(drop => <path key={drop} className="yarrow-drop" d="M115 117c-2 3-3 4-3 6a3 3 0 0 0 6 0c0-2-1-3-3-6z"
        style={{ '--drop-delay': `${640 + drop * 94}ms`, '--drop-drift': `${-14 - drop % 3 * 7}px` } as CSSProperties} />)}
      <path className="yarrow-heart" d="M111 32c-12-7-8-14-3-11 2 1 2 2 3 3 1-3 4-4 6-2 5 4-2 8-6 10Z" fill="#ba586c" />
    </g>}
  </svg>;
}
