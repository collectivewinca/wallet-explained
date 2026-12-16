import type { TokenMetadata } from './types';

function fallbackLabel(mint: string): string {
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`;
}

export function hasMeaningfulTokenMetadata(mint: string, metadata: TokenMetadata): boolean {
  const fallback = fallbackLabel(mint);
  return Boolean(metadata.logoUrl || metadata.name !== fallback || metadata.symbol !== fallback);
}

export function isLikelySpamToken(input: {
  mint: string;
  amount: number;
  metadata: TokenMetadata;
  usdPrice?: number;
}): boolean {
  if (input.usdPrice !== undefined) {
    return input.usdPrice === 0 || input.amount * input.usdPrice === 0;
  }
  return !hasMeaningfulTokenMetadata(input.mint, input.metadata);
}

export function visibleTokens<T extends { possibleSpam?: boolean }>(items: T[], showHidden: boolean): T[] {
  return showHidden ? items : items.filter((item) => !item.possibleSpam);
}

export function displayedUnpricedTokens<T>(items: T[], showHidden: boolean, collapsedLimit = 8): T[] {
  return showHidden ? items : items.slice(0, collapsedLimit);
}
