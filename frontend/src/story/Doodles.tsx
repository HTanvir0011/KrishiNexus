import { cn } from "../lib/format";

// Width / height of each cut-out in public/doodles (pen drawings generated with Gemini, stored as alpha-only masks).
const RATIO = { grass: "2400 / 187", village: "2400 / 182", market: "1200 / 283", harvest: "1200 / 201", haor: "1200 / 138",
  plants: "948 / 427", store: "952 / 664", sunrise: "1044 / 236", truck: "735 / 420", desk: "875 / 552" } as const;

/**
 * Pen drawings for the overview. The file is only a mask, so the drawing takes the colour of the text around it:
 * ink on the page, cream on the green band. Give it a height or a width; the other follows. Decorative only.
 */
export function Doodle({ name, className }: { name: keyof typeof RATIO; className?: string }) {
  const url = `url(/doodles/${name}.webp)`;
  return <span aria-hidden className={cn("doodle block shrink-0", className)} style={{ aspectRatio: RATIO[name], maskImage: url, WebkitMaskImage: url }} />;
}
