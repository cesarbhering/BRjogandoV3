// What the app sends to PUT /api/push/device, checked. Returns the device, or null when something is wrong.
const LIMITS = { follows: 300, matches: 300, exceptions: 300 };
const isId = (id) => Number.isSafeInteger(id) && id > 0;

/** A device's address at Firebase: long, random, and the only thing that identifies (and protects) it. */
export const parseAddress = (value) => (typeof value === "string" && /^[\w:.-]{20,1024}$/.test(value) ? value : null);

export function parseDevice(body) {
  const address = parseAddress(body?.address);
  if (!address || !["android", "ios"].includes(body.platform)) return null;
  for (const [list, max] of Object.entries(LIMITS)) if (!Array.isArray(body[list]) || body[list].length > max) return null;
  if (!body.follows.every((f) => ["team", "player"].includes(f?.type) && isId(f.id))) return null;
  if (![...body.matches, ...body.exceptions].every(isId)) return null;
  return {
    address,
    previousAddress: parseAddress(body.previousAddress),
    platform: body.platform,
    locale: body.locale === "en" ? "en" : "pt-BR",
    soon: body.soon === true,
    live: body.live === true,
    result: body.result === true,
    follows: body.follows.map(({ type, id }) => ({ type, id })),
    matches: body.matches,
    exceptions: body.exceptions,
  };
}
