import {
  PawPrint,
  ChevronDown,
  ChevronUp,
  Menu,
  PanelLeft,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type MouseEvent,
} from "react";
import { AlarmWatch } from "./alarm-watch";
import { DueBanner } from "./due-banner";
import { companion } from "./companion";
import { CREATORS, DOCK, GUIDES, NAV_GROUPS, type NavItem } from "@/config/nav";
import { useChromeHidden } from "@/hooks/use-chrome";
import { unlockAudio } from "@/lib/audio";
import { clearHomeReturn } from "@/lib/place";
import { usePrefs, type RailMode } from "@/lib/session";

export type SiteLinkProps = {
  href: NavItem["to"];
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-current"?: "page";
  onClick?: () => void;
};
type Panel = "menu" | "access" | null;
type Frame = {
  path: string;
  title: string;
  children?: ReactNode;
  side?: ReactNode;
  Link?: ComponentType<SiteLinkProps>;
  reading?: boolean;
  guide?: boolean;
};

function AccessPanel({ guide }: { guide: boolean }) {
  const prefs = usePrefs();
  return (
    <div className="quick-access">
      <fieldset>
        <legend>Reading text size</legend>
        {([1, 1.25, 1.5, 2] as const).map((value) => (
          <button
            className="btn"
            key={value}
            aria-pressed={value === prefs.scale}
            onClick={() => prefs.setScale(value)}
          >
            {100 * value}%
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>Line spacing</legend>
        {(["compact", "roomy", "open"] as const).map((value) => (
          <button
            className="btn"
            key={value}
            aria-pressed={value === prefs.spacing}
            onClick={() => prefs.setSpacing(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </fieldset>
      {!guide && (
        <fieldset>
          <legend>Appearance</legend>
          {(["gold", "ink", "contrast"] as const).map((value, i) => (
            <button
              className="btn"
              key={value}
              aria-pressed={value === prefs.theme}
              onClick={() => prefs.setTheme(value)}
            >
              {["Gold", "Light", "High contrast"][i]}
            </button>
          ))}
        </fieldset>
      )}
      <button
        className="btn"
        aria-pressed={prefs.navAlways}
        onClick={() => prefs.setNavAlways(!prefs.navAlways)}
      >
        Pin navigation · {prefs.navAlways ? "On" : "Off"}
      </button>
      <button
        className="btn"
        aria-pressed={prefs.motion === "reduce"}
        onClick={() => prefs.setMotion(prefs.motion === "reduce" ? "system" : "reduce")}
      >
        Reduce motion · {prefs.motion === "reduce" ? "On" : "Off"}
      </button>
      {guide && (
        <p className="text-sm">
          Text settings apply to explanations. Diagrams and controls keep their own scale.
        </p>
      )}
      <a href="/settings">All accessibility settings →</a>
    </div>
  );
}

function NativeLink(props: SiteLinkProps) {
  return <a {...props} />;
}
export function SiteFrame({
  path,
  title,
  Link = NativeLink,
  children,
  side,
  reading,
  guide,
}: Frame) {
  const navAlways = usePrefs((state) => state.navAlways);
  const rail = usePrefs((state) => state.rail);
  const setRail = usePrefs((state) => state.setRail);
  const [panel, setPanel] = useState<Panel>(null);
  const [field, setField] = useState(false);
  const [petError, setPetError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLButtonElement>(null);
  const access = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const chrome = useChromeHidden(!!panel || field, navAlways);
  const consolePage = path === "/console/";
  const [bar, setBar] = useState(false);
  useEffect(() => {
    if (!consolePage || !bar) return;
    const closeDock = (event: Event) => {
      const target = event.composedPath()[0];
      if (target instanceof Element && !target.closest("[data-mjb-dock],.bottom,.site-panel"))
        setBar(false);
    };
    const narrow = matchMedia("(max-width:768px)");
    const reset = () => setBar(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || dialog.current?.open) return;
      reset();
      document.querySelector<HTMLButtonElement>("button[data-mjb-dock]")?.focus();
    };
    narrow.addEventListener("change", reset);
    document.addEventListener("pointerdown", closeDock);
    document.addEventListener("focusin", closeDock);
    document.addEventListener("keydown", escape);
    return () => {
      narrow.removeEventListener("change", reset);
      document.removeEventListener("pointerdown", closeDock);
      document.removeEventListener("focusin", closeDock);
      document.removeEventListener("keydown", escape);
    };
  }, [consolePage, bar]);
  const [previews, setPreviews] = useState(false);
  useEffect(() => {
    if (!guide) return;
    document.documentElement.toggleAttribute("data-mjb-overlay", !!panel);
    return () => document.documentElement.removeAttribute("data-mjb-overlay");
  }, [guide, panel]);

  useEffect(() => {
    void companion().catch(() => {});
    const focus = (e: FocusEvent) => {
      const target = e.composedPath()[0];
      setField(
        target instanceof HTMLElement &&
          target.matches("input,textarea,select,[contenteditable=true]"),
      );
    };
    const blur = () => setField(false);
    const fromConsole = (e: Event) => {
      restore.current = e.target as HTMLElement;
      if (restore.current.hasAttribute("data-mjb-dock")) setBar((value) => !value);
      else setPanel("menu");
    };
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("mjb-open", fromConsole);
    return () => {
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("mjb-open", fromConsole);
    };
  }, []);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (panel) {
      if (!node.open) node.showModal();
      node.scrollTop = 0;
      close.current?.focus({ preventScroll: true });
    } else if (node.open) {
      node.close();
      const trigger = restore.current;
      // A collapsed menu opener disappears once the dock returns.
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else end.current?.focus({ preventScroll: true });
    }
  }, [panel]);

  useEffect(() => {
    if (!guide) return;
    document.documentElement.dataset.mjbRail = rail;
    document.documentElement.dataset.mjbBars = chrome.hidden ? "hidden" : "shown";
    document.documentElement.dataset.mjbDockState = bar ? "open" : "closed";
    const toggle = document.querySelector("button[data-mjb-dock]");
    toggle?.setAttribute("aria-expanded", String(bar));
    toggle?.setAttribute("aria-label", bar ? "Hide site navigation" : "Show site navigation");
  }, [guide, rail, chrome.hidden, bar]);

  function open(e: MouseEvent<HTMLElement>, value: Panel) {
    if (!panel) restore.current = e.currentTarget;
    chrome.show();
    setPanel(value);
  }

  function navigation(item: NavItem, dock = false) {
    const { to, label, icon: Icon } = item;
    const current = path === to || (to === "/research/" && guide && path !== CREATORS.to);
    if (to === "/settings")
      return (
        <button
          className="nav-link"
          key={to}
          aria-haspopup="dialog"
          aria-label={label}
          onClick={(e) => open(e, "access")}
        >
          <Icon aria-hidden size={22} />
          <span>{label}</span>
        </button>
      );
    return (
      <Link
        key={to}
        className={dock ? undefined : "nav-link"}
        href={to}
        aria-label={dock && to === "/research/" ? "Guides · Interactive guides" : label}
        aria-current={current ? "page" : undefined}
        onClick={() => {
          if (to === "/") clearHomeReturn();
          setPanel(null);
        }}
      >
        <Icon aria-hidden size={dock ? 20 : 22} />
        {dock ? to === "/research/" ? "Guides" : label : <span>{label}</span>}
      </Link>
    );
  }

  const groups = (
    <>
      {NAV_GROUPS.main.map((item) =>
        item.to !== "/research/" ? (
          navigation(item)
        ) : (
          <div key={item.to} className="guide-choice">
            {navigation(item)}
            <button
              className="top-icon menu-preview"
              aria-label="Preview all six guides"
              aria-expanded={previews}
              onClick={() => setPreviews(!previews)}
            >
              <ChevronDown aria-hidden size={19} />
            </button>
            {previews && (
              <div className="mini-guides">
                {GUIDES.map((g) => (
                  <a key={g.id} href={g.path}>
                    <img alt="" src={`/guide-previews/${g.id}.webp`} width="600" height="400" />
                    <span>
                      {g.id} · {g.name}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        ),
      )}
      <div className="menu-break" />
      {NAV_GROUPS.menu.map((item) => navigation(item))}
      <button
        className="nav-link"
        aria-label="MJB pets"
        onClick={() => {
          setPanel(null);
          setPetError(false);
          requestAnimationFrame(() => void companion(true).catch(() => setPetError(true)));
        }}
      >
        <PawPrint aria-hidden size={22} />
        <span>MJB pets</span>
      </button>
      <div className="menu-break" />
      {NAV_GROUPS.resources.map((item) => navigation(item))}
    </>
  );
  return (
    <div
      className="app"
      data-chrome={chrome.hidden ? "hidden" : "shown"}
      data-rail={rail}
      data-reading={reading ? "1" : "0"}
      onPointerDown={unlockAudio}
    >
      {!guide && (
        <a
          className="btn btn-primary absolute left-3 top-3 z-50 -translate-y-[200%] focus:translate-y-0"
          href="#main"
        >
          Skip to content
        </a>
      )}
      {chrome.hidden && !consolePage && (
        <div className="chrome-reveal">
          <button
            aria-label="Show navigation"
            onClick={() => {
              chrome.show();
              requestAnimationFrame(() =>
                (end.current?.offsetWidth ? end.current : access.current)?.focus({
                  preventScroll: true,
                }),
              );
            }}
          >
            <ChevronUp size={23} aria-hidden />
          </button>
          <button aria-label="Menu" aria-haspopup="dialog" onClick={(e) => open(e, "menu")}>
            <Menu size={22} aria-hidden />
          </button>
        </div>
      )}
      {!consolePage && (
        <aside className="rail" aria-label="Sidebar">
          <Link
            href="/"
            className="rail-brand mb-2 flex items-center gap-2 px-3 py-2 text-inherit no-underline"
            aria-label="MJB ADHD home"
            onClick={clearHomeReturn}
          >
            <img
              src="/media/mjb-emblem.jpg?v=20261221"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 rounded-full object-cover"
            />
            <span className="brand-name font-serif text-xl text-ink">MJB ADHD</span>
          </Link>
          <nav className="rail-scroll flex flex-col gap-1" aria-label="Primary">
            {groups}
          </nav>
          <div className="rail-modes">
            <label className="flex items-center gap-2 text-sm" htmlFor="site-rail">
              <PanelLeft aria-hidden size={17} /> Sidebar
            </label>
            <select
              id="site-rail"
              className="input"
              value={rail}
              onChange={(e) => setRail(e.target.value as RailMode)}
            >
              <option value="expanded">Expanded</option>
              <option value="compact">Compact</option>
              <option value="closed">Hide</option>
            </select>
          </div>
        </aside>
      )}
      <div className="column">
        {!consolePage && (
          <header className="topbar" inert={chrome.hidden || undefined}>
            <button
              type="button"
              className="menu-open"
              aria-label="Menu"
              aria-haspopup="dialog"
              onClick={(e) => open(e, "menu")}
            >
              <Menu aria-hidden size={19} />
              <span>Menu</span>
            </button>
            {rail === "closed" && (
              <button
                className="btn rail-reveal"
                aria-label="Show sidebar"
                onClick={() => setRail("expanded")}
              >
                <PanelLeft size={19} />
              </button>
            )}
            <Link
              className="mobile-mjb"
              href="/"
              aria-label="MJB ADHD home"
              onClick={clearHomeReturn}
            >
              <img
                src="/media/mjb-emblem.jpg?v=20261221"
                alt=""
                width={34}
                height={34}
                className="rounded-full"
              />
            </Link>
            <p className="m-0 min-w-0 truncate font-serif text-xl text-ink">{title}</p>
            <button
              ref={access}
              className="top-icon ml-auto"
              aria-label="Accessibility"
              aria-haspopup="dialog"
              onClick={(e) => open(e, "access")}
            >
              <SlidersHorizontal aria-hidden size={19} />
            </button>
            <Link href="/explore" className="top-icon" aria-label="Search">
              <Search aria-hidden size={19} />
            </Link>
          </header>
        )}
        <DueBanner />
        {petError && <p role="status">Your pet couldn’t load. Try again when online.</p>}
        {children}
      </div>
      {side}
      {(!consolePage || bar) && (
        <nav className="bottom" aria-label="Primary" inert={chrome.hidden || undefined}>
          {DOCK.map((item) => navigation(item, true))}
          <button ref={end} type="button" aria-haspopup="dialog" onClick={(e) => open(e, "menu")}>
            <Menu aria-hidden size={20} />
            Menu
          </button>
        </nav>
      )}
      <dialog
        ref={dialog}
        className="site-panel"
        aria-labelledby="mjb-panel-heading"
        onCancel={(event) => {
          event.preventDefault();
          setPanel(null);
        }}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          if (
            event.target === dialog.current &&
            event.clientX > dialog.current.getBoundingClientRect().right
          )
            setPanel(null);
        }}
      >
        <div className="panel-heading">
          <h2 id="mjb-panel-heading">{panel === "access" ? "Accessibility" : "MJB ADHD"}</h2>
          <button
            ref={close}
            className="top-icon"
            aria-label="Close"
            onClick={() => setPanel(null)}
          >
            <X size={22} aria-hidden />
          </button>
        </div>
        {panel === "menu" && (
          <nav className="panel-links" aria-label="Menu">
            {groups}
          </nav>
        )}
        {panel === "access" && <AccessPanel guide={!!guide} />}
      </dialog>
      <AlarmWatch />
    </div>
  );
}
