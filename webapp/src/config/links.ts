/**
 * One list for public links. Add a row here when a URL is ready.
 * Pending rows have no href and are not turned into buttons.
 * Do not invent an address, and do not point these at private folders.
 */
export type LinkStatus = "recorded" | "pending";
export type LinkPlace = "main" | "about" | "evidence" | "later" | "support";

export type SiteLink = {
  id: string;
  label: string;
  handle: string;
  href?: string;
  status: LinkStatus;
  place: LinkPlace;
  note?: string;
};

export const LINKS: readonly SiteLink[] = [
  {
    id: "adhd-uk",
    label: "ADHD UK",
    handle: "Online support groups",
    href: "https://adhduk.co.uk/support/",
    status: "recorded",
    place: "support",
    note: "Meet others with ADHD in a video group or join a question and answer session with a guest speaker.",
  },
  {
    id: "addiss",
    label: "ADDISS",
    handle: "ADHD information for families",
    href: "https://www.addiss.co.uk/",
    status: "recorded",
    place: "support",
    note: "Find resources for parents and professionals, or contact the team by phone or email with a question about ADHD.",
  },
  {
    id: "parkinsons-uk",
    label: "Parkinson’s UK",
    handle: "Local and online groups",
    href: "https://www.parkinsons.org.uk/community/groups",
    status: "recorded",
    place: "support",
    note: "Find a group near you or online for people living with Parkinson’s, their families and carers.",
  },
  {
    id: "autistic-doctors-international",
    label: "Autistic Doctors International",
    handle: "Peer support and healthcare research",
    href: "https://autisticdoctorsinternational.com/about-us",
    status: "recorded",
    place: "support",
    note: "Read about barriers to healthcare for autistic adults and the peer support available to autistic doctors and medical students.",
  },
  {
    id: "wales-autism-research-centre",
    label: "Wales Autism Research Centre",
    handle: "Take part in autism research",
    href: "https://www.cardiff.ac.uk/wales-autism-research-centre",
    status: "recorded",
    place: "support",
    note: "Explore Cardiff University’s free resources or find out how autistic people and their families can get involved in research.",
  },
  {
    id: "website",
    label: "Website",
    handle: "mjb-adhd.org.uk",
    href: "https://mjb-adhd.org.uk/",
    status: "recorded",
    place: "main",
  },
  {
    id: "x-brand",
    label: "X",
    handle: "@MJB_ADHD",
    href: "https://x.com/MJB_ADHD",
    status: "recorded",
    place: "main",
    note: "On the public contact page.",
  },
  {
    id: "instagram",
    label: "Instagram",
    handle: "@mjb.adhd.advocacy",
    href: "https://www.instagram.com/mjb.adhd.advocacy",
    status: "recorded",
    place: "main",
    note: "On the public contact page.",
  },
  {
    id: "threads",
    label: "Threads",
    handle: "@mjb.adhd.advocacy",
    href: "https://www.threads.com/@mjb.adhd.advocacy",
    status: "recorded",
    place: "main",
    note: "On the public contact page.",
  },
  {
    id: "facebook",
    label: "Facebook",
    handle: "public page",
    href: "https://www.facebook.com/profile.php?id=61594521742233",
    status: "recorded",
    place: "main",
    note: "On the public contact page. A shorter permanent URL can replace this later.",
  },
  {
    id: "email-gmail",
    label: "Email",
    handle: "mjb.adhd.advocacy@gmail.com",
    href: "mailto:mjb.adhd.advocacy@gmail.com?subject=Message%20via%20MJB%20ADHD",
    status: "recorded",
    place: "main",
    note: "General inbox on the public contact page.",
  },
  {
    id: "email-proton",
    label: "Email",
    handle: "mjb.adhd.advocacy@proton.me",
    href: "mailto:mjb.adhd.advocacy@proton.me",
    status: "recorded",
    place: "main",
    note: "Professional inbox on the public contact page.",
  },
  {
    id: "reddit",
    label: "Reddit",
    handle: "u/MJB-ADHD",
    href: "https://www.reddit.com/user/MJB-ADHD/",
    status: "recorded",
    place: "main",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    handle: "mjb-adhd",
    href: "https://www.linkedin.com/in/mjb-adhd",
    status: "recorded",
    place: "main",
    note: "Owner-supplied public profile.",
  },
  {
    id: "youtube-channel",
    label: "YouTube",
    handle: "@N1TRO",
    href: "https://www.youtube.com/@N1TRO",
    status: "recorded",
    place: "main",
    note: "Owner-supplied public channel. Separate from the evidence playlist.",
  },
  {
    id: "youtube-playlist",
    label: "YouTube",
    handle: "Evidence playlist",
    href: "https://youtube.com/playlist?list=PLUn0dkqrcx6Sg1GK3qd8loMae8Unw5BJk",
    status: "recorded",
    place: "evidence",
    note: "A playlist, not a channel homepage.",
  },
  { id: "bluesky", label: "Bluesky", handle: "Not added yet", status: "pending", place: "later" },
  { id: "tiktok", label: "TikTok", handle: "Not added yet", status: "pending", place: "later" },
  { id: "substack", label: "Newsletter", handle: "Not added yet", status: "pending", place: "later" },
  { id: "mastodon", label: "Mastodon", handle: "Not added yet", status: "pending", place: "later" },
  { id: "discord", label: "Discord", handle: "Not added yet", status: "pending", place: "later" },
  { id: "podcast", label: "Podcast", handle: "Not added yet", status: "pending", place: "later" },
  { id: "spotify", label: "Spotify", handle: "Not added yet", status: "pending", place: "later" },
  { id: "youtube-music", label: "YouTube Music", handle: "Not added yet", status: "pending", place: "later" },
];

export function linksFor(place: LinkPlace): SiteLink[] {
  return LINKS.filter((item) => item.place === place && item.status === "recorded" && item.href);
}

export const LATER_LINKS = LINKS.filter((item) => item.status === "pending");
