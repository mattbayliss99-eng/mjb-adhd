import { createFileRoute } from "@tanstack/react-router";
import { ReadingPackPanel } from "@/components/reading-pack";
import { ToolsPanel } from "@/components/tools-panel";

export const Route = createFileRoute("/tools")({ component: ToolsPage });

function ToolsPage() {
  return (
    <div className="flex flex-col gap-6 px-4 py-4">
      <nav className="no-print flex flex-wrap gap-x-4 text-sm" aria-label="Tools">
        <a href="#reminders" className="py-3">
          Reminders
        </a>
        <a href="#journal-heading" className="py-3">
          Journal
        </a>
        <a href="#reading-pack" className="py-3">
          Reading pack
        </a>
      </nav>
      <div className="no-print">
        <ToolsPanel />
      </div>
      <div id="reading-pack" className="scroll-mt-20">
        <ReadingPackPanel />
      </div>
    </div>
  );
}
