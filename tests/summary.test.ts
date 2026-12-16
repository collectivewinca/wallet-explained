import { describe, expect, it } from 'vitest';
import { buildWalletSummary } from '@/lib/summary';
import type { Holding } from '@/lib/types';

function holding(overrides: Partial<Holding>): Holding {
  return {
    kind: 'spl',
    name: 'Token',
    symbol: 'TOKEN',
    amount: 1,
    decimals: 6,
    usdValue: 1,
    change24h: 0,
    ...overrides,
  };
}

describe('buildWalletSummary', () => {
  it('uses plain English with the largest holding and biggest mover', () => {
    const summary = buildWalletSummary([
      holding({ kind: 'sol', name: 'Solana', symbol: 'SOL', usdValue: 80, change24h: 2 }),
      holding({ name: 'USD Coin', symbol: 'USDC', usdValue: 20, change24h: 0 }),
    ], 100);

    expect(summary).toBe('This wallet is worth about $100.00. Most of it is in SOL (80%). Today it went up about 1.6%, mostly because of SOL.');
  });

  it('uses the largest token when SOL is not dominant', () => {
    const summary = buildWalletSummary([
      holding({ kind: 'sol', name: 'Solana', symbol: 'SOL', usdValue: 10, change24h: 0 }),
      holding({ name: 'Jupiter', symbol: 'JUP', usdValue: 90, change24h: -2 }),
    ], 100);

    expect(summary).toContain('Most of it is in JUP (90%).');
    expect(summary).toContain('went down about 1.8%');
  });

  it('does not call a minority share most of the wallet', () => {
    const summary = buildWalletSummary([
      holding({ name: 'Jupiter', symbol: 'JUP', usdValue: 40, change24h: 1 }),
      holding({ name: 'USD Coin', symbol: 'USDC', usdValue: 35, change24h: 0 }),
      holding({ name: 'Pyth Network', symbol: 'PYTH', usdValue: 25, change24h: 0 }),
    ], 100);
    expect(summary).toContain('The biggest piece is JUP (40%).');
    expect(summary).not.toContain('Most of it is in JUP');
  });

  it('says small moves in plain language', () => {
    const summary = buildWalletSummary([
      holding({ kind: 'sol', name: 'Solana', symbol: 'SOL', usdValue: 10, change24h: 0.01 }),
      holding({ name: 'USD Coin', symbol: 'USDC', usdValue: 90, change24h: -0.01 }),
    ], 100);
    expect(summary).toContain('Today it moved less than 0.1%');
  });

  it('explains empty wallets without jargon', () => {
    expect(buildWalletSummary([], 0)).toBe('This wallet does not have any priced SOL or tokens right now.');
  });

  it('says movement is unknown when no priced holding has a 24h change', () => {
    const summary = buildWalletSummary([
      holding({ kind: 'sol', name: 'Solana', symbol: 'SOL', usdValue: 80, change24h: null }),
    ], 80);
    expect(summary).toContain('We could not tell how it moved today.');
  });

  it('calculates mixed daily movement from prior values', () => {
    const summary = buildWalletSummary([
      holding({ name: 'Token A', symbol: 'AAA', usdValue: 120, change24h: 20 }),
      holding({ name: 'Token B', symbol: 'BBB', usdValue: 80, change24h: -20 }),
    ], 200);

    expect(summary).toContain('Today it moved less than 0.1%');
    expect(summary).not.toContain('went up about 4.0%');
  });

  it('qualifies movement when some priced value lacks movement data', () => {
    const summary = buildWalletSummary([
      holding({ name: 'Unknown Move', symbol: 'UNKNOWN', usdValue: 990, change24h: null }),
      holding({ name: 'Known Move', symbol: 'KNOWN', usdValue: 10, change24h: 10 }),
    ], 1000);

    expect(summary).toContain('We only have today\'s movement for part of the wallet.');
    expect(summary).toContain('That part went up about 10.0%');
  });

});
