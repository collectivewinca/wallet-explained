import { describe, expect, it, vi } from 'vitest';
import { PricingAdapter } from '@/lib/pricing';
import { coinGeckoSolResponse, geckoTerminalInfoResponse, geckoTerminalPriceResponse, jupMint, usdcMint } from './fixtures/pricing';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('PricingAdapter', () => {
  it('reads SOL price and 24h change from CoinGecko', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(coinGeckoSolResponse));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const quote = await adapter.getSolPrice();

    expect(quote).toEqual({ price: 57.51, change24h: 0.0029042116950733, source: 'live' });
    expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('api.coingecko.com/api/v3/simple/price'), expect.anything());
  });

  it('sends the optional CoinGecko demo key when configured', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(coinGeckoSolResponse));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1, coingeckoDemoApiKey: 'demo-key' });

    await adapter.getSolPrice();

    expect((fetchImpl.mock.calls[0][1]?.headers as Record<string, string>)['x-cg-demo-api-key']).toBe('demo-key');
  });

  it('reads batched SPL token prices and 24h changes from GeckoTerminal', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(geckoTerminalPriceResponse));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const quotes = await adapter.getTokenPrices([usdcMint, jupMint]);

    expect(quotes[usdcMint]).toEqual({ price: 1.0007905850671878, change24h: -0.018956065597713154, source: 'live' });
    expect(quotes[jupMint]).toEqual({ price: 0.21, change24h: 2.4, source: 'live' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toContain('include_24hr_price_change=true');
  });

  it('retries price requests after a 429', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'rate limited' }, 429))
      .mockResolvedValueOnce(jsonResponse(coinGeckoSolResponse));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1, retries: 1 });

    const quote = await adapter.getSolPrice();

    expect(quote.source).toBe('live');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('uses the 60-second in-memory cache for repeated price reads', async () => {
    let now = 1000;
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(coinGeckoSolResponse));
    const adapter = new PricingAdapter({ fetchImpl, now: () => now, ttlMs: 60_000 });

    await adapter.getSolPrice();
    await adapter.getSolPrice();
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    now += 61_000;
    await adapter.getSolPrice();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('uses the committed snapshot when live SOL pricing fails', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse({ error: 'down' }, 500));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1, retries: 0 });

    const quote = await adapter.getSolPrice();

    expect(quote.source).toBe('snapshot');
    expect(quote.price).toBeGreaterThan(0);
  });

  it('uses the committed snapshot for snapshot-backed tokens when live token pricing fails', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse({ error: 'down' }, 500));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1, retries: 0 });

    const quotes = await adapter.getTokenPrices([usdcMint]);

    expect(quotes[usdcMint]?.source).toBe('snapshot');
    expect(quotes[usdcMint]?.price).toBeGreaterThan(0);
  });

  it('returns null for an unpriced token outside the snapshot', async () => {
    const unknownMint = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse({ data: { attributes: { token_prices: {} } } }));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const quotes = await adapter.getTokenPrices([unknownMint]);

    expect(quotes[unknownMint]).toBeNull();
  });

  it('treats null API token prices as unavailable instead of zero', async () => {
    const unknownMint = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse({
      data: {
        attributes: {
          token_prices: {
            [usdcMint]: null,
            [unknownMint]: null,
          },
          h24_price_change_percentage: {
            [usdcMint]: '',
            [unknownMint]: '',
          },
        },
      },
    }));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const quotes = await adapter.getTokenPrices([usdcMint, unknownMint]);

    expect(quotes[usdcMint]?.source).toBe('snapshot');
    expect(quotes[usdcMint]?.price).toBeGreaterThan(0);
    expect(quotes[unknownMint]).toBeNull();
  });

  it('degrades to an unavailable price after at most one retry on persistent network failure', async () => {
    const unknownMint = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => {
      throw new Error('fetch failed');
    });
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1, retries: 5 });

    const quotes = await adapter.getTokenPrices([unknownMint]);

    expect(quotes[unknownMint]).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('degrades to an unavailable price after one retry when rate limiting persists', async () => {
    const unknownMint = '4uQeVj5tqViQh7yWWGStvkEG1Zmhx6uasJtWCJziofM';
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse({ error: 'rate limited' }, 429));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const quotes = await adapter.getTokenPrices([unknownMint]);

    expect(quotes[unknownMint]).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('reads token names and logos from GeckoTerminal token info', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(geckoTerminalInfoResponse));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const metadata = await adapter.getTokenMetadata(usdcMint);

    expect(metadata).toEqual({ name: 'USD Coin', symbol: 'USDC', logoUrl: 'https://example.test/usdc.png' });
  });

  it('removes invisible unicode control characters from token metadata', async () => {
    const unsafeResponse = {
      data: {
        attributes: {
          name: 'Safe\u202eToken',
          symbol: 'SA\u200fFE',
          image_url: 'https://example.test/token.png',
        },
      },
    };
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(unsafeResponse));
    const adapter = new PricingAdapter({ fetchImpl, baseDelayMs: 1 });

    const metadata = await adapter.getTokenMetadata(usdcMint);

    expect(metadata.name).toBe('SafeToken');
    expect(metadata.symbol).toBe('SAFE');
  });

});
