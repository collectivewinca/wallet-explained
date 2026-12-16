import type { Holding } from './types';

function money(value: number): string {
  if (value >= 1000) return Math.round(value).toLocaleString('en-US');
  if (value >= 1) return value.toFixed(2);
  return value.toFixed(4);
}

function percent(value: number): string {
  return `${Math.abs(value).toFixed(1)}%`;
}

export function buildWalletSummary(holdings: Holding[], totalUsd: number): string {
  const priced = holdings.filter((holding) => holding.usdValue !== undefined && holding.usdValue > 0);
  if (totalUsd <= 0 || priced.length === 0) {
    return 'This wallet does not have any priced SOL or tokens right now.';
  }

  const sorted = [...priced].sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));
  const largest = sorted[0];
  const largestPct = ((largest.usdValue ?? 0) / totalUsd) * 100;
  const firstSentence = `This wallet is worth about $${money(totalUsd)}.`;
  const roundedLargestPct = Math.round(largestPct);
  const secondSentence = largestPct >= 50
    ? `Most of it is in ${largest.symbol} (${roundedLargestPct}%).`
    : `The biggest piece is ${largest.symbol} (${roundedLargestPct}%).`;

  const movable = priced.filter((holding) => typeof holding.change24h === 'number' && Number.isFinite(holding.change24h));
  if (movable.length === 0) {
    return `${firstSentence} ${secondSentence} We could not tell how it moved today.`;
  }

  let currentValueWithMovement = 0;
  let previousValueWithMovement = 0;
  let biggestDriver: Holding | undefined;
  let biggestImpact = 0;

  for (const holding of movable) {
    const currentValue = holding.usdValue ?? 0;
    const move = holding.change24h ?? 0;
    const previousValue = currentValue / (1 + move / 100);
    currentValueWithMovement += currentValue;
    previousValueWithMovement += previousValue;
    const impact = Math.abs(currentValue - previousValue);
    if (impact > biggestImpact) {
      biggestImpact = impact;
      biggestDriver = holding;
    }
  }

  if (previousValueWithMovement === 0) {
    return `${firstSentence} ${secondSentence} We could not tell how it moved today.`;
  }

  const portfolioMove = ((currentValueWithMovement / previousValueWithMovement) - 1) * 100;
  const driver = biggestDriver ? `, mostly because of ${biggestDriver.symbol}` : '';
  const direction = portfolioMove >= 0 ? 'went up' : 'went down';
  const movementSentence = Math.abs(portfolioMove) < 0.1
    ? `moved less than 0.1%${driver}.`
    : `${direction} about ${percent(portfolioMove)}${driver}.`;

  const movementCoverage = currentValueWithMovement / totalUsd;
  if (movementCoverage < 0.95) {
    return `${firstSentence} ${secondSentence} We only have today's movement for part of the wallet. That part ${movementSentence}`;
  }
  return `${firstSentence} ${secondSentence} Today it ${movementSentence}`;
}
