import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { HELP } from "@/data/feed";
import { linksFor } from "@/config/links";

export const Route = createFileRoute("/help")({ component: HelpPage });

function HelpPage() {
  return (
    <div className="px-4 py-4">
      <h1 className="font-serif text-3xl text-ink">An assurance isn’t a safety plan.</h1>
      <p>
        This is navigation, not clinical care. MJB does not watch this page, answer emergencies, or replace the clinician
        who holds responsibility for you. Nothing here is a request for casework.
      </p>
      <ul className="m-0 list-none p-0">
        {HELP.map((item) => (
          <li key={item.href} className="border-b border-line py-3">
            <h2 className="m-0 text-xl text-ink">
              <a href={item.href}>{item.title}</a>
            </h2>
            <p className="mb-0 mt-1">{item.body}</p>
          </li>
        ))}
      </ul>
      <p>
        Non-urgent contact: <Link to="/contact">Follow & contact</Link>. Messages there are not monitored as emergencies.
      </p>
      <p>
        Danger: <a href="tel:999">999</a>. Urgent, not an emergency: <a href="tel:111">NHS 111</a>. Samaritans:{" "}
        <a href="tel:116123">116 123</a>.
      </p>
      <section id="independent-support" aria-labelledby="support-title" className="mt-8 scroll-mt-24 border-t border-line pt-5">
        <h2 id="support-title" className="m-0 font-serif text-2xl text-ink">Independent organisations</h2>
        <p>These links take you to each organisation’s own website. Each works independently of MJB.</p>
        <ul className="m-0 grid list-none gap-3 p-0">
          {linksFor("support").map(({ id, label, href, handle, note }) => (
            <li key={id} className="rounded-xl border border-line bg-surface p-4">
              <h3 className="m-0 text-lg">
                <a href={href}>{label} <ArrowUpRight aria-hidden className="inline" size={18} /></a>
              </h3>
              <strong className="text-ink">{handle}</strong>
              <p className="mb-0 mt-1">{note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
