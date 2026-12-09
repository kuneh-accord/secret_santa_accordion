// Loads the Accordion brand fonts if they are present in /public/fonts.
// If they are missing the page quietly uses the system font stack from styles.css.

const FONTS: { family: string; file: string; weight: string }[] = [
  { family: "Messina Sans", file: "MessinaSans-Regular.otf", weight: "400" },
  { family: "Messina Sans", file: "MessinaSans-SemiBold.otf", weight: "600" },
  { family: "Messina Sans", file: "MessinaSans-Bold.otf", weight: "700" },
  { family: "Messina Sans Mono", file: "MessinaSansMono-Regular.otf", weight: "400" },
];

export function loadBrandFonts(): void {
  if (typeof FontFace === "undefined") return;
  for (const f of FONTS) {
    const face = new FontFace(f.family, `url(./fonts/${f.file})`, { weight: f.weight, display: "swap" });
    face.load().then((loaded) => document.fonts.add(loaded)).catch(() => {});
  }
}
