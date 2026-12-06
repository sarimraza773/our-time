export function GamingRoomArtwork() {
  return <div className="gaming-room-art" aria-hidden="true">
    <svg className="gaming-jersey" viewBox="0 0 240 270" focusable="false">
      <defs>
        <linearGradient id="jersey-fabric" x2="1" y2="1">
          <stop stopColor="#c0e2f4" /><stop offset=".48" stopColor="#7eb4d3" /><stop offset="1" stopColor="#4680a6" />
        </linearGradient>
        <pattern id="jersey-weave" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 1h8M1 0v8" stroke="#ebf9ff" strokeWidth=".5" opacity=".22" />
        </pattern>
      </defs>
      <path d="M117 44v-8a9 9 0 1 1 9-9" fill="none" stroke="#d8b16a" strokeWidth="3" />
      <path d="M117 44 53 80h128z" fill="#815943" stroke="#b58566" strokeWidth="3" />
      <path id="gaming-shirt-shape" d="M90 61q27 20 54 0l37 15 34 46-36 22-15-18 4 108q-50 18-102 0l4-108-15 18-36-22 34-46z" fill="url(#jersey-fabric)" />
      <use href="#gaming-shirt-shape" fill="url(#jersey-weave)" />
      <path d="M90 61q27 20 54 0M19 122l36 22m124 0 36-22M66 231q51 17 102 0" fill="none" stroke="#e2eef3" strokeWidth="5" />
      <path d="M64 88q12 26 2 123m105-123q-12 26-2 123" fill="none" stroke="#345a7c" strokeWidth="2" opacity=".55" />
      <text x="117" y="112" textAnchor="middle" fill="#172c43" fontFamily="sans-serif" fontSize="15" fontWeight="800" letterSpacing="1">DE BRUYNE</text>
      <text x="117" y="188" textAnchor="middle" fill="#172c43" fontFamily="sans-serif" fontSize="71" fontWeight="800">17</text>
    </svg>
    <svg className="gaming-desk" viewBox="0 0 1000 158" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id="gaming-desk-wood" x2="0%" y2="100%"><stop stopColor="#473d42" /><stop offset="1" stopColor="#87665a" /></linearGradient>
        <linearGradient id="gaming-desk-edge">
          <stop stopColor="#749fcd" stopOpacity=".12" /><stop offset=".2" stopColor="#79c0e9" />
          <stop offset=".5" stopColor="#a3c7f1" /><stop offset=".75" stopColor="#b792cd" /><stop offset="1" stopColor="#aa99d6" stopOpacity=".12" />
        </linearGradient>
      </defs>
      <ellipse cx="500" cy="143" rx="479" ry="13" fill="#0a1527" opacity=".52" />
      <path d="M67 38h21l-8 103q-7 5-13 0zm845 0h21v103q-7 5-14 0z" fill="#192a3e" stroke="#405671" strokeWidth="2" />
      <path d="M76 46h848v10H76z" fill="#162337" />
      <path d="M46 2h908l44 34H2z" fill="url(#gaming-desk-wood)" stroke="#9e8173" strokeWidth="1.5" />
      <path d="M37 12q187-3 339 0m237-3q207 3 350 1M18 28q109 2 237-1m460 1q149 3 266-2" fill="none" stroke="#ad9183" opacity=".38" />
      <path d="M2 36h996v8q0 4-5 4H7q-5 0-5-4Z" fill="#252939" stroke="#514e59" />
      <path d="M12 42h976" stroke="url(#gaming-desk-edge)" strokeWidth="3" strokeLinecap="round" />
    </svg>
    <svg className="gaming-controls" viewBox="0 0 500 158" preserveAspectRatio="xMidYMin meet" focusable="false">
      <defs>
        <pattern id="gaming-desk-keys" width="11" height="8" patternUnits="userSpaceOnUse">
          <rect x="1" y="1" width="8.5" height="5.5" rx="1.2" fill="#8da9be" /><path d="M3 2.5h2" stroke="#d0e4eb" strokeWidth=".65" />
        </pattern>
      </defs>
      <path d="M235 0h30l6 9h-42z" fill="#273c54" stroke="#59718a" />
      <path d="M106 12h244l13 27H92z" fill="#14263b" stroke="#7893ac" strokeWidth="1.3" />
      <path d="M110 15h235l6 17H103z" fill="url(#gaming-desk-keys)" />
      <path d="M180 32h79l2 3h-82z" fill="#a8bed0" />
      <path d="M99 39h257" stroke="url(#gaming-desk-edge)" strokeWidth="1.6" />
      <path d="M376 10h66l16 30h-80z" fill="#1b2a40" stroke="#7585ab" strokeDasharray="2 2" />
      <path d="M394 33q-5-6-2-13 2-8 13-8 10 0 17 10 6 11-4 13Z" fill="#293e56" stroke="#90adc2" />
      <path d="m404 16 3 6" stroke="#9ed1ef" strokeWidth="2" strokeLinecap="round" />
      <g className="gaming-chair">
        <path d="M250 130v13m-37 6 37-6 37 6m-37-5v8" fill="none" stroke="#607d99" strokeWidth="4" strokeLinecap="round" />
        <path d="M215 117 204 99m81 18 11-18m-100 0h15m78 0h15" stroke="#516b84" strokeWidth="5" strokeLinecap="round" />
        <path d="M212 117q-4-6-7-25l-5-24q-2-7 5-9l15-4q5-2 10 2h40q5-4 10-2l15 4q7 2 5 9l-5 24q-4 20-7 25z" fill="#243850" stroke="#6a8aa7" strokeWidth="1.8" />
        <path d="M220 73q30-7 60 0l-6 32q-24 11-48 0Z" fill="#385470" />
        <path d="M209 67q9-7 18-4m64 4q-9-7-18-4" fill="none" stroke="#8bb8d4" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M207 119q15-7 43-5 26-2 43 5l4 7q0 5-12 7h-70q-12-2-12-7z" fill="#263e58" stroke="#557692" strokeWidth="1.4" />
      </g>
    </svg>
    <GamingSpeaker side="left" />
    <GamingSpeaker side="right" />
    <svg className="gaming-headphones" viewBox="0 0 54 66" focusable="false">
      <path d="M0 7h19q6 0 6 6v4" fill="none" stroke="#7c9bb9" strokeWidth="3" strokeLinecap="round" />
      <path d="M7 44V35q0-19 19-19t19 19v9" fill="none" stroke="#9ab6ce" strokeWidth="5" />
      <path d="M12 35q0-14 14-14t14 14" fill="none" stroke="#263d58" strokeWidth="3" />
      <rect x="4" y="36" width="13" height="21" rx="5" fill="#243a54" stroke="#81a3c1" strokeWidth="1.6" />
      <rect x="35" y="36" width="13" height="21" rx="5" fill="#243a54" stroke="#81a3c1" strokeWidth="1.6" />
      <path d="M43 53q-3 10-11 10h-3" fill="none" stroke="#7496b7" strokeWidth="2" strokeLinecap="round" />
    </svg>
  </div>;
}

function GamingSpeaker({ side }: { side: 'left' | 'right' }) {
  return <svg className={`gaming-speaker gaming-speaker-${side}`} viewBox="0 0 40 64" focusable="false">
    <rect x="2" y="3" width="36" height="59" rx="6" fill="#152940" stroke="#55748e" strokeWidth="2" />
    <rect x="6" y="8" width="28" height="48" rx="4" fill="#0f1b2e" />
    <circle cx="20" cy="21" r="6" fill="#2c445e" stroke="#93aec1" />
    <circle cx="20" cy="40" r="10" fill="#24394f" stroke="#4f6e8a" strokeWidth="2" />
    <circle cx="20" cy="40" r="4" fill="#3d5770" />
    <path d="M17 55h6" stroke="#93c9e9" strokeLinecap="round" />
  </svg>;
}

