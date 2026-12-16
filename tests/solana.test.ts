import { describe, expect, it } from 'vitest';
import { mergeSplHoldings } from '@/lib/solana';

describe('mergeSplHoldings', () => {
  it('combines multiple token accounts for the same mint', () => {
    expect(mergeSplHoldings([
      { mint: 'mint-a', amount: 1.5, decimals: 6 },
      { mint: 'mint-a', amount: 2.25, decimals: 6 },
      { mint: 'mint-b', amount: 4, decimals: 9 },
    ])).toEqual([
      { mint: 'mint-a', amount: 3.75, decimals: 6 },
      { mint: 'mint-b', amount: 4, decimals: 9 },
    ]);
  });
});
