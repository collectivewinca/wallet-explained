import { describe, expect, it } from 'vitest';
import { displayedUnpricedTokens, isLikelySpamToken, visibleTokens } from '@/lib/spam';

const mint = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';

describe('spam token handling', () => {
  it('flags unknown unpriced tokens and zero-value tokens without hiding metadata-backed tokens', () => {
    const fallback = { name: '4uQe…iofM', symbol: '4uQe…iofM' };
    expect(isLikelySpamToken({ mint, amount: 1, metadata: fallback })).toBe(true);
    expect(isLikelySpamToken({ mint, amount: 1, metadata: { name: 'Real Token', symbol: 'REAL' } })).toBe(false);
    expect(isLikelySpamToken({ mint, amount: 10, metadata: { name: 'Dust', symbol: 'DUST' }, usdPrice: 0 })).toBe(true);
    expect(isLikelySpamToken({ mint, amount: 10, metadata: { name: 'Real Token', symbol: 'REAL' }, usdPrice: 0.1 })).toBe(false);
  });

  it('keeps hidden tokens available behind the toggle instead of dropping them', () => {
    const items = [
      { mint: 'visible', possibleSpam: false },
      { mint: 'hidden', possibleSpam: true },
    ];
    expect(visibleTokens(items, false).map((item) => item.mint)).toEqual(['visible']);
    expect(visibleTokens(items, true).map((item) => item.mint)).toEqual(['visible', 'hidden']);
  });

  it('shows every unpriced token after hidden tokens are expanded', () => {
    const items = Array.from({ length: 10 }, (_, index) => ({ mint: `mint-${index}` }));
    expect(displayedUnpricedTokens(items, false)).toHaveLength(8);
    expect(displayedUnpricedTokens(items, true)).toHaveLength(10);
  });
});
