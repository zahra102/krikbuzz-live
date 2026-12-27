export function formatOvers(legalBalls = 0) { return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`; }
