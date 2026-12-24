export type ThemeId = "dark" | "light" | "noir" | "beyond";

export type ThemeMeta = {
  id: ThemeId;
  label: string;
  legacyLabel?: string;
  description: string;
  swatches: [string, string, string];
  badge: string;
};

export const THEMES: ThemeMeta[] = [
  {
    id: "dark",
    label: "Batcave",
    legacyLabel: "Batcave Mode",
    description: "Graphite #101318, bone white, brass #E4BA58 & warm windows.",
    swatches: ["#101318", "#E4BA58", "#E9E5D8"],
    badge: "DEFAULT",
  },
  {
    id: "light",
    label: "Wayne Manor",
    legacyLabel: "Daylight Mode",
    description: "Warm ivory, walnut trim, crisp ink & deep bronze.",
    swatches: ["#F5F1E8", "#8A5F1A", "#261E16"],
    badge: "DAYLIGHT",
  },
  {
    id: "noir",
    label: "Gotham Noir",
    description:
      "High-contrast charcoal, silver, stark white & one yellow signal.",
    swatches: ["#0D0E10", "#F2CF3B", "#F5F6F7"],
    badge: "CONTRAST",
  },
  {
    id: "beyond",
    label: "Beyond",
    description: "Obsidian, cool slate gray & sharp crimson wing accents.",
    swatches: ["#0A0B0E", "#E03A4A", "#DCE1E8"],
    badge: "CRIMSON",
  },
];

export const brand = {
  name: "Broke Batman",
  tagline: "Gotham isn't paying the bills.",
  description:
    "A Gotham Art Deco job search command center for tracking applications, interviews, recruiter emails, and hiring analytics.",
  /**
   * Original geometric bat silhouette with angular wings, pointed ears,
   * and a tailored tie negative-space cutout (viewBox 0 0 64 40).
   */
  markViewBox: "0 0 64 40",
  markPath:
    "M2 9L14 14L20 11L25 2L29 9L32 7L35 9L39 2L44 11L50 14L62 9L55 24L45 25L39 30L34 28L32 39L30 28L25 30L19 25L9 24Z",
  /** Negative-space necktie cutout centered under the collar */
  tiePath: "M30.4 13.5H33.6L32.8 17.2L34.3 25.5L32 29.8L29.7 25.5L31.2 17.2Z",
  /** Minimalist 16px-legible wing path without ultra-fine knot detail */
  markSimplePath:
    "M2 9L16 14L24 3L29 10L32 8L35 10L40 3L48 14L62 9L53 26L41 28L32 38L23 28L11 26Z",
  /** Subtle tie slit for small icon sizes */
  tieSimplePath: "M30.5 14H33.5L32 28Z",
};

export const alfredCopy = {
  emptyInbox(commentary: boolean) {
    return commentary
      ? "No new signals, sir. Even Gotham sleeps occasionally."
      : "No pending email suggestions require review.";
  },
  offerBanner(commentary: boolean) {
    return commentary
      ? "Wayne Manor can keep the lights on."
      : "Offer stage reached.";
  },
  noPendingBriefing(commentary: boolean) {
    return commentary
      ? "All quiet above the skyline, sir. Perhaps review saved roles or file a fresh lead."
      : "No urgent items pending. Review saved roles or add a new application.";
  },
  caseSaved(commentary: boolean) {
    return commentary
      ? "Case filed. Now we wait for Gotham HR."
      : "Application saved.";
  },
  emptyCases(commentary: boolean) {
    return commentary
      ? "Apparently vigilantism doesn’t count as professional experience."
      : "Add your first application to start tracking your search.";
  },
  emptyMissions(commentary: boolean) {
    return commentary
      ? "No missions tonight. Enjoy the calm while it lasts."
      : "No scheduled items in this view.";
  },
  batSignalQuiet(commentary: boolean) {
    return commentary
      ? "The Bat-Signal is dark, sir. Every overdue lead and inbox item is accounted for."
      : "Zero urgent items need attention right now.";
  },
  streakSeven(commentary: boolean) {
    return commentary ? "Alfred recommends sunlight." : "7+ day streak active.";
  },
};
