import { AgentTraceVisualizer } from "../components/AgentTraceVisualizer";
import { ModelStatusStrip } from "../components/ModelStatusStrip";
import { PriceMonitorPanel } from "../components/PriceMonitorPanel";
import { TruckPoolMap } from "../components/TruckPoolMap";

/** Everything the system did for the last question, for a judge who wants the engineering: agents, tools, models, trucks and the price forecast. */
export default function TechnicalLog() {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
      <AgentTraceVisualizer maxHeightClass="max-h-[640px]" />
      <ModelStatusStrip />
      <TruckPoolMap />
      <PriceMonitorPanel />
    </div>
  );
}
