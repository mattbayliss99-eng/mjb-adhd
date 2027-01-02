import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CREATORS, FOLLOW } from "@/config/nav";
import { DIRECTORY, GROUP_LABELS, GROUP_ORDER } from "@/data/reader-bank";
import { isCataloguePage, articleByPath } from "@/data/imported";
import { SessionProvider } from "@/lib/session";
import { SiteFrame, type SiteLinkProps } from "./site-frame";

function ReaderLink({ href, ...rest }: SiteLinkProps) {
  if (href === "/research/" || href === "/sources/method/" || href === CREATORS.to)
    return <a href={href} {...rest} />;
  if (href === "/explore") return <Link to={href} search={{ topic: "", q: "" }} {...rest} />;
  return <Link to={href} activeOptions={{ exact: href === "/" }} {...rest} />;
}

function Chrome({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const shellTitle: Record<string, string> = {
    "/": "Home",
    "/explore": "Explore",
    "/saved": "Saved",
    "/tools": "Tools",
    "/help": "Help with care",
    "/myths": "Bad assumptions",
    "/contact": "Follow & contact",
    "/settings": "Accessibility",
    "/decks": "Decks",
    "/article": "Article",
    "/questionnaire-demo": "Questionnaire",
    "/questionnaires": "Self-profiles",
    "/proposals": "Proposed explanations",
  };
  const article = shellTitle[path] ? undefined : articleByPath(path);
  const title = path.startsWith("/post/")
    ? "Reading"
    : path.startsWith("/deck/")
      ? "Deck"
      : path.startsWith("/questionnaires/")
        ? "Self-profile"
        : shellTitle[path] || article?.title || "MJB ADHD";
  const reading = path.startsWith("/post/") || Boolean(article);

  const discover = (
    <aside className="side" aria-label="Discover">
      <form action="/explore" className="mb-4">
        <label className="field">
          <span className="sr-only">Search</span>
          <input className="input" name="q" placeholder="Search MJB" />
        </label>
      </form>
      <section className="card mb-4">
        <h2 className="m-0 text-xl">Explore</h2>
        <ul className="m-0 mt-2 list-none p-0">
          {GROUP_ORDER.map((id) => {
            const count = DIRECTORY.filter(
              (page) => page.group === id && isCataloguePage(page.path),
            ).length;
            return (
              <li key={id}>
                <Link
                  to="/explore"
                  search={{ topic: id, q: "" }}
                  className="flex items-baseline justify-between gap-3 py-2 text-ink no-underline"
                >
                  <span>{GROUP_LABELS[id]}</span>
                  <span className="text-sm text-muted">{count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card mb-4">
        <h2 className="m-0 text-xl">Follow MJB</h2>
        <ul className="m-0 mt-2 list-none p-0">
          {FOLLOW.map((item) => (
            <li key={item.href}>
              <a href={item.href} className="block py-1">
                {item.label} · {item.handle}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="m-0 text-lg">Need help now?</h2>
        <p className="mb-0 text-sm">
          Danger: <a href="tel:999">999</a>. Urgent: <a href="tel:111">NHS 111</a>. Samaritans:{" "}
          <a href="tel:116123">116 123</a>. MJB does not monitor urgent messages.
        </p>
      </section>
    </aside>
  );
  return (
    <SiteFrame path={path} title={title} reading={reading} Link={ReaderLink} side={discover}>
      <main id="main">{children}</main>
    </SiteFrame>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Chrome>{children}</Chrome>
    </SessionProvider>
  );
}
