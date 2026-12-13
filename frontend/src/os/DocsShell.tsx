import { DocsPage } from "../pages/DocsPage";
import { Hero } from "../story/Hero";

/** /docs: the whitepaper under the same hero band as the overview and the guide. */
export default function DocsShell() {
  return (
    <main id="main">
      <Hero
        id="docs-title"
        title="KrishiNexus OS technical whitepaper"
        lede="This page talks to the running backend: call any MCP tool, test each AI layer, recompute the metrics and run the regression suite live."
        photos={["cold-storage"]}
      />
      <div className="mx-auto max-w-[1440px] px-[5%] pt-8 pb-16">
        <DocsPage />
      </div>
    </main>
  );
}
