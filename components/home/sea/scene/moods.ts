// The light at each of the six stops, for the light and the dark theme. The scene blends from one to the next as you
// travel. Light theme: a pearl morning that ends under stars (from stop 4 the words on top turn light, see home-sea.tsx).
// Dark theme: moonlit mist all the way to the stars. Colours are what you see on screen (the shaders do no conversion).
export type Mood = {
  zenith: string; horizon: string; glow: string; deep: string; // sky top, sky at the waterline, light source, water
  glowPower: number; stars: number; mist: number; shafts: number;
  dust: string; dustSolid: number; // sound particles; 1 = drawn like paint (day), 0 = adds light (night)
  stone: string; lamp: number; // the monument's colour, and how strongly the bars glow
};

const NIGHT: Mood[] = [
  { zenith: "#071722", horizon: "#2d6571", glow: "#9fe3e4", deep: "#04161d", glowPower: 0.55, stars: 0.45, mist: 0.75, shafts: 0.6, dust: "#9ff0ee", dustSolid: 0.1, stone: "#8fb9be", lamp: 0.95 },
  { zenith: "#08131f", horizon: "#2c5a70", glow: "#ffb487", deep: "#041420", glowPower: 0.5, stars: 0.55, mist: 0.55, shafts: 0.5, dust: "#b4f3ee", dustSolid: 0.1, stone: "#8fb4c0", lamp: 1 },
  { zenith: "#0a1222", horizon: "#3c5570", glow: "#ffa673", deep: "#06131f", glowPower: 0.6, stars: 0.6, mist: 0.45, shafts: 0.55, dust: "#ffd2b0", dustSolid: 0.1, stone: "#9aacbd", lamp: 1.1 },
  { zenith: "#101226", horizon: "#8a4b43", glow: "#ff9560", deep: "#0a1220", glowPower: 0.75, stars: 0.65, mist: 0.4, shafts: 0.5, dust: "#ffc9a3", dustSolid: 0.05, stone: "#a79aa8", lamp: 1.1 },
  { zenith: "#06101f", horizon: "#23596a", glow: "#7fdfe0", deep: "#031019", glowPower: 0.45, stars: 0.9, mist: 0.35, shafts: 0.45, dust: "#a9f2ef", dustSolid: 0, stone: "#8fb3bf", lamp: 1.15 },
  { zenith: "#030913", horizon: "#16475a", glow: "#ffb07e", deep: "#020a12", glowPower: 0.35, stars: 1, mist: 0.25, shafts: 0.7, dust: "#ffe0c6", dustSolid: 0, stone: "#8aa9b8", lamp: 1.3 },
];

const DAY: Mood[] = [
  { zenith: "#6fb0bb", horizon: "#eadccb", glow: "#ffd6a3", deep: "#1f6f7b", glowPower: 0.42, stars: 0, mist: 0.8, shafts: 0.55, dust: "#0f6e79", dustSolid: 1, stone: "#e6efed", lamp: 0.34 },
  { zenith: "#68aab8", horizon: "#efd5bb", glow: "#ffc48a", deep: "#1c6a78", glowPower: 0.48, stars: 0, mist: 0.55, shafts: 0.55, dust: "#0f6e79", dustSolid: 1, stone: "#eceee9", lamp: 0.38 },
  { zenith: "#6a9fb2", horizon: "#f2c09a", glow: "#ffa76c", deep: "#215f70", glowPower: 0.55, stars: 0, mist: 0.45, shafts: 0.6, dust: "#a8481b", dustSolid: 1, stone: "#efe6df", lamp: 0.45 },
  ...NIGHT.slice(3),
];

export const moodsFor = (dark: boolean) => (dark ? NIGHT : DAY);
