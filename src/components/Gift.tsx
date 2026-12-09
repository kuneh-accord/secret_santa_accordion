// Line-art gift. Light lines on a deep-red box with a citron ribbon.

export function Gift({ open = false, idle = false, size = 240 }: { open?: boolean; idle?: boolean; size?: number }) {
  const line = "#f6d3d7";
  return (
    <svg className={`gift ${open ? "gift--open" : ""} ${idle ? "gift--idle" : ""}`} viewBox="0 0 240 240" width={size} height={size} role="img" aria-label="A wrapped gift">
      <g fill="none" stroke={line} strokeWidth="1" strokeLinejoin="miter">
        <rect x="54" y="116" width="132" height="96" fill="#8f0f1b" />
        <rect x="108" y="116" width="24" height="96" fill="#eefb87" stroke="#eefb87" />
        <g className="gift__lid">
          <rect x="44" y="88" width="152" height="28" fill="#161b25" />
          <rect x="108" y="88" width="24" height="28" fill="#eefb87" stroke="#eefb87" />
          <path d="M120 88 C98 52 62 58 74 78 C82 90 110 90 120 88 Z" />
          <path d="M120 88 C142 52 178 58 166 78 C158 90 130 90 120 88 Z" />
        </g>
      </g>
      <g className="gift__sparkle" fill="#eefb87">
        <path d="M32 54 l3 9 9 3 -9 3 -3 9 -3 -9 -9 -3 9 -3z" />
        <path d="M206 40 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" />
        <path d="M210 150 l2.5 7 7 2.5 -7 2.5 -2.5 7 -2.5 -7 -7 -2.5 7 -2.5z" />
      </g>
    </svg>
  );
}
