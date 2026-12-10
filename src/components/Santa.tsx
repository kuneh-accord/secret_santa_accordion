// A flat, friendly Santa. Drawn in SVG so it stays sharp and needs no image file.

export function Santa({ size = 280, angry = false }: { size?: number; angry?: boolean }) {
  return (
    <svg className={angry ? "santa santa--angry" : "santa"} viewBox="0 0 240 270" width={size} height={size * 1.125} role="img" aria-label="Santa Claus">
      {/* coat */}
      <path d="M26 270 C26 222 62 204 120 204 C178 204 214 222 214 270 Z" fill="#7d0d19" />
      <path d="M104 210 L120 270 L136 210 Z" fill="#f4f1ea" />
      <rect x="112" y="226" width="16" height="44" fill="#f4f1ea" />
      <circle cx="120" cy="238" r="3" fill="#161b25" />
      <circle cx="120" cy="256" r="3" fill="#161b25" />
      {/* face */}
      <circle cx="120" cy="112" r="40" fill={angry ? "#f0a58a" : "#f2c7a3"} />
      <circle cx="96" cy="128" r="7" fill="#ee9a8c" opacity=".55" />
      <circle cx="144" cy="128" r="7" fill="#ee9a8c" opacity=".55" />
      {/* beard */}
      <path
        d="M80 116 C76 168 96 208 120 210 C144 208 164 168 160 116 C152 134 140 142 120 142 C100 142 88 134 80 116 Z"
        fill="#f4f1ea"
        stroke="#d6dbe5"
        strokeWidth="1"
      />
      <path d="M92 168 q8 8 14 0 M134 168 q8 8 14 0 M112 186 q8 8 16 0" fill="none" stroke="#d6dbe5" strokeWidth="1.5" strokeLinecap="round" />
      {/* moustache, nose, mouth */}
      <path d="M120 134 C112 124 94 126 92 138 C100 146 114 144 120 138 C126 144 140 146 148 138 C146 126 128 124 120 134 Z" fill="#f4f1ea" stroke="#d6dbe5" strokeWidth="1" />
      <circle cx="120" cy="126" r="8" fill="#e8907c" />
      {angry ? (
        <path d="M110 157 q10 -9 20 0" fill="none" stroke="#9e1220" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <ellipse cx="120" cy="153" rx="7" ry="4" fill="#9e1220" />
      )}
      {/* eyes and brows */}
      <circle cx="104" cy="112" r="3.4" fill="#161b25" />
      <circle cx="136" cy="112" r="3.4" fill="#161b25" />
      {angry ? (
        <>
          <path d="M94 100 L113 108 M146 100 L127 108" fill="none" stroke="#f4f1ea" strokeWidth="5" strokeLinecap="round" />
          <path d="M120 92 q-3 4 0 8 M125 92 q-3 4 0 8" fill="none" stroke="#b3261e" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <path d="M96 103 q8 -6 16 0 M128 103 q8 -6 16 0" fill="none" stroke="#f4f1ea" strokeWidth="4" strokeLinecap="round" />
      )}
      {/* hat */}
      <path d="M78 90 C76 48 104 22 138 24 C168 26 190 44 198 70 C182 62 168 72 164 90 Z" fill="#d4202f" stroke="#7d0d19" strokeWidth="1" />
      <rect x="72" y="82" width="98" height="22" rx="11" fill="#f4f1ea" stroke="#d6dbe5" strokeWidth="1" />
      <circle cx="200" cy="70" r="14" fill="#f4f1ea" stroke="#d6dbe5" strokeWidth="1" />
    </svg>
  );
}
