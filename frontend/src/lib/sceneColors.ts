/** Every colour drawn on canvas, SVG or WebGL, as #rrggbb (Three.js, 2D canvas and SVG attributes read these strings). Palette steps are noted per entry. */
export const SCENE_COLORS = {
  obsidian: "#090d16",
  skyLight: "#F0F6F8",     // sky-50
  keyLight: "#ffffff",
  chamberLight: "#6FA8B5", // sky-400
  alarmLight: "#DE5B50",   // rose-400
  gridMajor: "#36423C",    // slate-700
  gridMinor: "#2A342F",    // slate-800
  walls: "#6FA8B5",        // sky-400
  shelf: "#36423C",        // slate-700
  none: "#000000",
  // Same encoding as the overview quota bar: traders slate, plant owners cerulean, farmers mustard (open = bright).
  slots: {
    trader: "#5F6A64",       // slate-500
    owner: "#3B7383",        // sky-600
    farmerBooked: "#946A00", // amber-600
    farmerOpen: "#EDB723",   // amber-400
  },
  openGlow: "#D49F12",     // amber-500
  // Optical grader canvas. Detection boxes, tray and scan line follow the palette; produce colours are real fruit and stay as drawn.
  grader: {
    boxA: "#007556",        // emerald-600
    boxBruise: "#946A00",   // amber-600
    boxBlight: "#CC3A2D",   // rose-500
    boxSmall: "#5F6A64",    // slate-500
    boxLabel: "#ffffff",    // white
    trayFrom: "#EFECE3",    // slate-100
    trayTo: "#E2DDCF",      // slate-200
    stem: "#2f7a3a",        // green stem on brinjal and chili, off palette
    scan: "#006A4E",        // emerald-700 (brand)
    scanFadeFrom: "rgba(0,106,78,0)",   // emerald-700 at 0
    scanFadeTo: "rgba(0,106,78,0.28)",  // emerald-700 at 28%
    produce: {
      "Cardinal Potato": ["#b5604f", "#7d3a2f"],
      "Diamant Potato": ["#d9b26a", "#a07a3c"],
      "Green Chili": ["#3fa34d", "#1f6b2c"],
      Brinjal: ["#6b3a8c", "#3d1f55"],
      Mango: ["#e8b23a", "#b36d1f"],
      Banana: ["#e6cf4a", "#a08a1d"],
    } as Record<string, [string, string]>,
  },
  // Haor story card (SVG): near-black flood water, off palette.
  haor: {
    water: "#03050a",
    river: "#05070c",
  },
} as const;
