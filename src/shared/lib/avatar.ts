/**
 * Avatar fills under white initials. Fixed hex, not palette classes: the
 * 500s are too light for white text (2.1-3.8:1) and the 600-700s are
 * remapped to light text shades in dark mode (globals.css). Each is >= 4.5:1.
 */
export const AVATAR_COLORS = [
  "bg-[#0f766e]",
  "bg-[#2563eb]",
  "bg-[#b45309]",
  "bg-[#7c3aed]",
  "bg-[#e11d48]",
];

/** Neutral fill for unknown or unassigned people, also >= 4.5:1 with white. */
export const AVATAR_NEUTRAL = "bg-[#5e7085]";

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? "")
    .join("");
}

export function colorForKey(key: string): string {
  const hash = [...key].reduce((a, c) => a + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
