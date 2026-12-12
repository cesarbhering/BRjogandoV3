// A team's initials, shown where it has no logo and no country: "Legends Gaming" -> "LG", "XPANDA" -> "XP".
export function teamInitials(name) {
  const words = String(name || "").replace(/^ex-/i, "").match(/[\p{L}\p{N}]+/gu) || [];
  if (!words.length) return "?";
  const letters = words.length > 1 ? words.slice(0, 3).map((word) => [...word][0]) : [...words[0]].slice(0, 2);
  return letters.join("").toUpperCase();
}
