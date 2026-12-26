import { DocsPage } from "../pages/DocsPage";
import { Hero } from "../story/Hero";
import { WRAP } from "../story/parts";

/** /docs: the whitepaper under the same hero as the guide. */
export default function DocsShell() {
  return (
    <main id="main" className="story">
      <Hero
        id="docs-title"
        title="KrishiNexus OS technical whitepaper"
        lede="This page talks to the running backend: call any MCP tool, test each AI layer, recompute the metrics and run the regression suite live."
        photo="cold-storage"
      />
      <div className={`${WRAP} pt-10 lg:pt-14`}>
        <DocsPage />
      </div>
    </main>
  );
}
