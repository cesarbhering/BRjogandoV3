// Fighting games come from start.gg, not PandaScore. Their matches and players are served in PandaScore's shape, with ids of
// their own range, so the two can never be taken for each other (PandaScore's are a few million).
export const FIGHTING_ID_START = 900_000_000_000;
export const isFightingId = (id) => Number(id) >= FIGHTING_ID_START;
