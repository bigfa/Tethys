export function computeGraceUntil(currentPeriodEnd: string | null): string {
  const base = currentPeriodEnd ? new Date(currentPeriodEnd).getTime() : Date.now();
  return new Date(base + 30 * 24 * 60 * 60 * 1000).toISOString();
}
