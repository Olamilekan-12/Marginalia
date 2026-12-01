/** The masthead's tabs. A section appears here when it exists, so nothing in the navigation is a dead end. */
export const SECTIONS = [
  { href: "/desk", label: "Conversations", match: "/desk" },
  { href: "/library", label: "Library", match: "/library" },
  { href: "/reports", label: "Reports", match: "/reports" },
] as const;
