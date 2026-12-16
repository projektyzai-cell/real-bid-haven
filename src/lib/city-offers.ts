/** Stable ordering of available cities, followed by randomly ordered empty cities. */
export function orderCitySlugs(
  slugs: readonly string[],
  counts: Readonly<Record<string, number>>,
  emptyCityOrder: readonly string[],
): string[] {
  const emptyRanks = new Map(emptyCityOrder.map((slug, index) => [slug, index]));
  return [...slugs].sort((a, b) => {
    const countA = counts[a] ?? 0;
    const countB = counts[b] ?? 0;
    if (countA !== countB) return countB - countA;
    if (countA > 0) return 0;
    return (emptyRanks.get(a) ?? slugs.length) - (emptyRanks.get(b) ?? slugs.length);
  });
}

export function shuffleCitySlugs(slugs: readonly string[], random = Math.random): string[] {
  const shuffled = [...slugs];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
}