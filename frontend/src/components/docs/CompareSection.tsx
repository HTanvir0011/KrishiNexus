import { ArrowUpRight, CheckCircle2 } from "lucide-react";

type Mark = "full" | "part" | "none" | "unknown";

const MARKS: Record<Mark, { label: string; className: string }> = {
  full: { label: "Core feature", className: "text-emerald-700" },
  part: { label: "Partly, or limited", className: "text-amber-700" },
  none: { label: "Not in its public description, as far as we know", className: "text-slate-500" },
  unknown: { label: "Unclear from its public material", className: "text-slate-500" },
};

/** Drawn marks in one stroke weight (text glyphs such as ◐ render at different sizes, or as emoji, from font to font). */
function MarkIcon({ mark }: { mark: Mark }) {
  return (
    <svg viewBox="0 0 16 16" className={`size-4 shrink-0 ${MARKS[mark].className}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      {mark === "full" && <circle cx="8" cy="8" r="5.25" fill="currentColor" />}
      {mark === "part" && <><circle cx="8" cy="8" r="5.25" /><path d="M8 2.75a5.25 5.25 0 0 1 0 10.5z" fill="currentColor" stroke="none" /></>}
      {mark === "none" && <path d="M4.5 8h7" />}
      {mark === "unknown" && <><path d="M6.1 6.2a2 2 0 1 1 2.7 1.9c-.5.2-.8.6-.8 1.1v.5" /><circle cx="8" cy="11.9" r=".4" fill="currentColor" /></>}
    </svg>
  );
}

const PRODUCTS = ["KrishiNexus", "Farmer.Chat (Digital Green)", "Plantix", "KissanAI", "DeHaat"];

/** Capabilities only, read from each product's public description; a cell is a mark or a short plain statement, never a figure. */
const ROWS: { feature: string; cells: (Mark | string)[] }[] = [
  { feature: "Languages", cells: ["Bangla only, with regional dialect words matched", "Many, across several countries", "Many", "Several Indian languages", "Hindi and other Indian languages"] },
  { feature: "Where it is used today", cells: ["A demo only; a pilot is proposed for Jan–Mar 2027, and no study with farmers has been run yet", "Deployed with partner organisations in several countries", "A widely used public app", "A public app in India", "A network of farm centres in India"] },
  { feature: "Ask any farming question by voice or text", cells: ["full", "full", "part", "full", "part"] },
  { feature: "Diagnose a crop problem from a photo", cells: ["part", "part", "full", "unknown", "part"] },
  { feature: "Answers drawn from a vetted content library", cells: ["full", "full", "part", "unknown", "part"] },
  { feature: "Each number in a decision or library answer checked against its source before it is shown", cells: ["full", "none", "none", "none", "none"] },
  { feature: "Sell now, store or join a pooled truck, priced for the farmer's lot", cells: ["full", "none", "none", "none", "part"] },
  { feature: "Cold-storage space, with a block on below-cost distress sales", cells: ["full", "none", "none", "none", "unknown"] },
  { feature: "Flood or weather alerts for the farmer's own area", cells: ["full", "unknown", "part", "unknown", "part"] },
  { feature: "Answers with no internet, on a village kiosk", cells: ["full", "none", "none", "none", "none"] },
  { feature: "Signed quality grade a buyer can verify", cells: ["full", "none", "none", "none", "unknown"] },
  { feature: "Inputs, credit and buyers through a physical network", cells: ["Simulated in this demo; no physical network", "none", "part", "none", "full"] },
];

const AHEAD = [
  "Scale: each of them is used by far more farmers than this demo, which has not yet been tested with farmers.",
  "Languages: they each work in several languages; KrishiNexus works in Bangla only.",
  "Photo diagnosis: Plantix names diseases, pests and deficiencies across many crops from one photo. Our trained photo model covers potato only, and its defect stage missed its target.",
  "Breadth: their content covers far more crops and topics, and DeHaat also sells inputs, buys produce and arranges credit through centres farmers can walk into.",
];

const DIFFERENT = [
  "Numbers are checked: every price, weight and score in a decision reply must match a tool's output and the decision must match the agents'; a library answer's numbers must come from the passages it cites. Otherwise the farmer gets the rules reply, with the reason. General guidance the library does not cover has nothing to check against, so it is marked with a caution.",
  "It decides, not only advises: sell now, store or join a pooled truck, worked out from the market spread and storage cost of the farmer's own lot, with a hard block on a below-cost distress sale. Market prices are modelled in this demo.",
  "Cold storage: it checks chamber space and temperature and can reserve a collective slot (chamber telemetry is modelled).",
  "Offline kiosk: the fine-tuned krishi-bangla model (through Ollama) and the Bangla Whisper run on the kiosk itself, so a village with no connection still gets an answer.",
  "Signed grades: every quality certificate is HMAC-signed, so an altered grade reads as altered.",
  "Haor flash-flood alert: a harvest-within-hours warning from radar and upstream rain. The radar pass is simulated in this build; the river discharge beside it is a live GloFAS model reading through Open-Meteo, not a gauge.",
];

export function CompareSection() {
  return (
    // A grid gap, not space-y: the paragraph's m-0 would cancel space-y's margin and butt it against the table.
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <p className="m-0 max-w-[44rem] text-[14.5px] leading-relaxed text-slate-600">
        Capabilities only, as each product describes itself in public. We have not tested the other four, and we quote no figures about them.
        A mark says a capability is described, not how well it works; their products change, so check their own material before relying on a cell.
      </p>

      <div className="surface min-w-0 p-4 sm:p-5">
        {/* relative: the sr-only cell labels are absolutely positioned and would otherwise widen the page. */}
        <div className="scroll-thin relative -mx-1 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
            <caption className="sr-only">Feature comparison of KrishiNexus with Farmer.Chat, Plantix, KissanAI and DeHaat</caption>
            <thead>
              <tr className="border-b border-slate-200 text-[12px] text-slate-500">
                <th scope="col" className="w-[26%] px-2 py-2 font-medium">Capability</th>
                {PRODUCTS.map((p, i) => (
                  <th key={p} scope="col" className={i === 0 ? "bg-emerald-50 px-2 py-2 font-semibold text-emerald-800" : "px-2 py-2 font-medium"}>{p}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.feature} className="border-b border-slate-100 align-top">
                  <th scope="row" className="px-2 py-2 font-semibold text-slate-900">{row.feature}</th>
                  {row.cells.map((cell, i) => (
                    <td key={PRODUCTS[i]} className={i === 0 ? "bg-emerald-50/60 px-2 py-2" : "px-2 py-2"}>
                      {cell in MARKS ? (
                        <>
                          <MarkIcon mark={cell as Mark} />
                          <span className="sr-only">{MARKS[cell as Mark].label}</span>
                        </>
                      ) : <span className="text-slate-700">{cell}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[12px] text-slate-500">
          {(Object.keys(MARKS) as Mark[]).map((mark) => (
            <li key={mark} className="flex items-center gap-1.5"><MarkIcon mark={mark} /> {MARKS[mark].label}</li>
          ))}
        </ul>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="surface p-4 sm:p-5">
          <h3 className="text-[15px] font-semibold text-slate-900">Where they are ahead</h3>
          <ul className="m-0 mt-3 grid list-none gap-2.5 p-0">
            {AHEAD.map((text) => (
              <li key={text} className="flex gap-2 text-[13.5px] leading-relaxed text-slate-700">
                <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden /> {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="surface p-4 sm:p-5">
          <h3 className="text-[15px] font-semibold text-slate-900">Where KrishiNexus is different</h3>
          <ul className="m-0 mt-3 grid list-none gap-2.5 p-0">
            {DIFFERENT.map((text) => (
              <li key={text} className="flex gap-2 text-[13.5px] leading-relaxed text-slate-700">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden /> {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
