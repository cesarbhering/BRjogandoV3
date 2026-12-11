// PandaScore names rounds and stages in English ("Lower bracket round 3", "Grand final"). Portuguese
// gets them translated piece by piece; unknown words stay as they are. "Upper bracket" and "lower
// bracket" stay in English: that's what Brazilian esports says ("Lower bracket rodada 3"). Used by the road to the title
// (app/composables/useRoad.js) and the share image (server/og/render.js).
const PT_ROUND_WORDS = [
  [/grand final/i, "grande final"],
  [/3rd place decider|third place( match| decider)?|3rd place( match)?/i, "disputa de 3º lugar"],
  [/upper bracket/i, "Upper bracket"],
  [/lower bracket/i, "Lower bracket"],
  [/quarterfinals?/i, "quartas de final"],
  [/semifinals?/i, "semifinal"],
  [/round of 16/i, "oitavas de final"],
  [/\bfinals?\b/i, "final"],
  [/\bround\b/i, "rodada"],
  [/\bmatch\b/i, "jogo"],
  [/\bdecider\b/i, "decisivo"],
  [/\bgroup\b/i, "grupo"],
];

export function translateRound(label, locale) {
  if (!label) return "";
  if (!String(locale || "").startsWith("pt")) return label;
  let text = label;
  for (const [pattern, word] of PT_ROUND_WORDS) text = text.replace(pattern, word);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
