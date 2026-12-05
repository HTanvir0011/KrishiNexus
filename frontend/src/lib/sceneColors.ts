/** Every colour the cold-storage 3D scene draws, as #rrggbb (Three.js reads these strings). Palette steps are noted per entry. */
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
} as const;
