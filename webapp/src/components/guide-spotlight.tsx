import { ArrowUpRight, ArrowRight } from "lucide-react";
import { GUIDES } from "@/config/nav";

export function GuideSpotlight() {
  return (
    <section className="guide-spotlight" aria-label="Interactive guides">
      <a className="spot-heading" href="/research/">
        <span className="spot-label">Interactive guides</span>
        <strong>Explore the brain and nervous system</strong>
        <span className="spot-all">
          All six guides <ArrowRight aria-hidden size={17} />
        </span>
      </a>
      <div className="spot-grid">
        {[GUIDES[4], GUIDES[0], GUIDES[5], GUIDES[3]].map(({ id, path, name, action }) => (
          <a className="spot-item" href={path} key={id}>
            <img src={`/guide-previews/${id}.webp`} width="600" height="400" alt="" />
            <span>
              <strong>{name}</strong>
              <span>{action}</span>
            </span>
            <ArrowUpRight size={16} aria-hidden />
          </a>
        ))}
      </div>
    </section>
  );
}
