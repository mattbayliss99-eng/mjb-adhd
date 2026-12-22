import {
  Bookmark,
  Brain,
  Compass,
  GalleryHorizontal,
  HeartHandshake,
  Home,
  Mail,
  OctagonX,
  SlidersHorizontal,
  Wrench,
  BookOpen,
  type LucideIcon,
} from "lucide-react";
import { linksFor } from "@/config/links";

export type AppTo =
  "/" | "/explore" | "/decks" | "/tools" | "/saved" | "/help" | "/myths" | "/contact" | "/settings";
export type NavItem = {
  to: AppTo | "/research/" | "/sources/method/";
  label: string;
  icon: LucideIcon;
};

const home = { to: "/", label: "Home", icon: Home } as const;
const guides = { to: "/research/", label: "Interactive guides", icon: Brain } as const;
const explore = { to: "/explore", label: "Explore", icon: Compass } as const;
const saved = { to: "/saved", label: "Saved", icon: Bookmark } as const;

// Both the reader and the standalone guides render these same destinations.
export const DOCK: readonly NavItem[] = [guides, explore, home, saved];
export const NAV_GROUPS: Record<"main" | "menu" | "resources", readonly NavItem[]> = {
  main: [home, guides, explore, saved],
  menu: [
    { to: "/decks", label: "Decks", icon: GalleryHorizontal },
    { to: "/help", label: "Help", icon: HeartHandshake },
    { to: "/myths", label: "Bad assumptions", icon: OctagonX },
    { to: "/contact", label: "Follow & contact", icon: Mail },
  ],
  resources: [
    { to: "/tools", label: "Tools", icon: Wrench },
    { to: "/settings", label: "Accessibility", icon: SlidersHorizontal },
    { to: "/sources/method/", label: "Sources", icon: BookOpen },
  ],
};

export const GUIDES = [
  {
    id: "01",
    path: "/brain/",
    name: "Brain atlas",
    action: "Explore 22 regions in plain English.",
  },
  {
    id: "02",
    path: "/trace/",
    name: "Dopamine signal",
    action: "Follow a signal from start to finish.",
  },
  {
    id: "03",
    path: "/visual-guide/",
    name: "Reading evidence",
    action: "Try four illustrated examples.",
  },
  {
    id: "04",
    path: "/visual-memory/",
    name: "Visual memory",
    action: "Try an untimed memory activity.",
  },
  {
    id: "05",
    path: "/console/",
    name: "3D Brain Console",
    action: "Rotate the brain and pick a region.",
  },
  {
    id: "06",
    path: "/medihacker/",
    name: "Medihacker",
    action: "Build your ADHD profile with a skill tree.",
  },
] as const;

export const FOLLOW = linksFor("main").map((item) => ({
  label: item.label,
  handle: item.handle,
  href: item.href as string,
}));
