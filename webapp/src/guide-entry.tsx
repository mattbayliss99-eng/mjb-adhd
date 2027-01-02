// Standalone guides keep their own DOM, history, shaders and gesture handlers.
// Mount only the shared reader controls. Shadow DOM isolates the guide styles.
import { createRoot } from "react-dom/client";
import { SiteFrame } from "@/components/site-frame";
import { SessionProvider, usePrefs } from "@/lib/session";
import { CREATORS, GUIDES } from "@/config/nav";
import { unlockAudio } from "@/lib/audio";
import styles from "./styles.css?inline";

const root = document.documentElement;
const page = location.pathname.replace(/index\.html$/, "").replace(/\/?$/, "/");
const title =
  page === CREATORS.to
    ? CREATORS.label
    : GUIDES.find(({ path }) => path === page)?.name ??
      (page === "/research/functions/" ? "Everyday functions" : "Interactive guides");
const host = document.createElement("mjb-navigation");
const shadow = host.attachShadow({ mode: "open" });
const css = document.createElement("style");
css.textContent =
  styles.replace(/\bhtml(?=\[|\s*\{)/g, ":host") +
  `
  :host { display:contents; font:16px/1.45 var(--font-sans); color-scheme:dark }
  :host([data-theme="ink"]) { color-scheme:light }
  .app,.column { display:contents }
  .rail { position:fixed; inset:0 auto 0 0; z-index:26; background:var(--color-canvas); border-right:1px solid var(--color-line) }
  .topbar { position:fixed; left:var(--mjb-edge); top:0; right:0; z-index:26; background:var(--color-canvas) }
  .column > :is([role=alert],[role=status]) { position:fixed; top:55px; left:var(--mjb-edge); right:0; z-index:65 }
  :host([console]) .bottom { bottom:58px; z-index:61; padding-bottom:0 }
  @media print { :host { display:none!important } }
`;
shadow.append(css);
const mount = document.createElement("div");
mount.style.display = "contents";
shadow.append(mount);
document.body.prepend(host);

function sync() {
  const { theme, font, vision, motion, spacing, scale } = usePrefs.getState();
  Object.assign(host.dataset, { theme, font, vision, motion, spacing, scale });
}
sync();
usePrefs.subscribe(sync);
if (page === "/console/") {
  host.setAttribute("console", "");
  new MutationObserver(() => document.dispatchEvent(new Event("mjb-motion")))
    .observe(root, {attributes:true,attributeFilter:["data-motion"]});
  for (const el of document.querySelectorAll("[data-mjb-menu],[data-mjb-dock]")) {
    el.addEventListener("click", () => el.dispatchEvent(new Event("mjb-open", { bubbles: true })));
  }
}
document.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });
root.dataset.mjbPage = page.split("/")[1];
root.dataset.mjbRail = usePrefs.getState().rail;
createRoot(mount).render(
  <SessionProvider>
    <SiteFrame path={page} title={title} guide />
  </SessionProvider>,
);
