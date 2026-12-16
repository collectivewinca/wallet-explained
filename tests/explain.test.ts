import { beforeEach, describe, expect, it, vi } from 'vitest';
import { explainWallet } from '@/lib/explain';
import { fetchWalletBalances } from '@/lib/solana';
import type { PricingAdapter } from '@/lib/pricing';

vi.mock('@/lib/solana', () => ({
  fetchWalletBalances: vi.fn(),
}));

const address = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';
const unknownMint = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';
const zeroMint = '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpThe9hXrVd';
const normalMint = 'So11111111111111111111111111111111111111112';

function adapter(overrides: {
  tokenPrices?: Record<string, { price: number; change24h: number | null; source: 'live' | 'snapshot' } | null>;
  metadata?: Record<string, { name: string; symbol: string; logoUrl?: string }>;
}): PricingAdapter {
  return {
    getSolPrice: vi.fn(async () => ({ price: 100, change24h: 0, source: 'live' as const })),
    getTokenPrices: vi.fn(async () => overrides.tokenPrices ?? {}),
    getTokenMetadata: vi.fn(async (mint: string) => overrides.metadata?.[mint] ?? {
      name: `${mint.slice(0, 4)}…${mint.slice(-4)}`,
      symbol: `${mint.slice(0, 4)}…${mint.slice(-4)}`,
    }),
  } as unknown as PricingAdapter;
}

describe('explainWallet token degradation and spam labelling', () => {
  beforeEach(() => {
    vi.mocked(fetchWalletBalances).mockResolvedValue({
      solAmount: 0,
      splTokens: [
        { mint: unknownMint, amount: 12, decimals: 6 },
        { mint: zeroMint, amount: 500, decimals: 6 },
        { mint: normalMint, amount: 1, decimals: 9 },
      ],
      tokenAccountCount: 3,
    });
  });

  it('keeps tokens with unavailable prices in the explanation and flags unknown unpriced tokens as possible spam', async () => {
    const result = await explainWallet(address, adapter({
      tokenPrices: {
        [unknownMint]: null,
        [zeroMint]: { price: 0, change24h: null, source: 'live' },
        [normalMint]: { price: 100, change24h: 1, source: 'live' },
      },
      metadata: {
        [normalMint]: { name: 'Wrapped SOL', symbol: 'wSOL' },
      },
    }));

    const unavailable = result.unpricedTokens.find((token) => token.mint === unknownMint);
    expect(unavailable).toMatchObject({ reason: 'price unavailable', possibleSpam: true });
    expect(result.holdings.find((holding) => holding.mint === zeroMint)?.possibleSpam).toBe(true);
    expect(result.holdings.find((holding) => holding.mint === normalMint)?.possibleSpam).toBe(false);
  });

  it('does not flag an unpriced token that has meaningful metadata', async () => {
    const result = await explainWallet(address, adapter({
      tokenPrices: {
        [unknownMint]: null,
        [zeroMint]: { price: 1, change24h: 0, source: 'live' },
        [normalMint]: { price: 100, change24h: 1, source: 'live' },
      },
      metadata: {
        [unknownMint]: { name: 'Real Token', symbol: 'REAL' },
        [normalMint]: { name: 'Wrapped SOL', symbol: 'wSOL' },
      },
    }));

    expect(result.unpricedTokens.find((token) => token.mint === unknownMint)?.possibleSpam).toBe(false);
  });
});
