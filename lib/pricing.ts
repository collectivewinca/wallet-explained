import type { PriceQuote, TokenMetadata } from './types';
import { snapshotSolQuote, snapshotTokenMetadata, snapshotTokenQuote } from './snapshot';

const COINGECKO_SIMPLE_PRICE = 'https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true';
const GECKOTERMINAL_PRICE = 'https://api.geckoterminal.com/api/v2/simple/networks/solana/token_price';
const GECKOTERMINAL_INFO = 'https://api.geckoterminal.com/api/v2/networks/solana/tokens';
const DEFAULT_TTL_MS = 60_000;
const BATCH_SIZE = 30;

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function chunks<T>(items: T[], size: number): T[][] {
  const output: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    output.push(items.slice(index, index + size));
  }
  return output;
}

export function shortMint(mint: string): string {
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`;
}

function cleanTokenText(value: string | undefined, fallback: string, maxLength: number): string {
  const cleaned = (value ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
  return (cleaned || fallback).slice(0, maxLength);
}

function cleanImageUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export class PricingAdapter {
  private cache = new Map<string, CacheEntry<unknown>>();

  constructor(
    private options: {
      fetchImpl?: FetchLike;
      ttlMs?: number;
      retries?: number;
      baseDelayMs?: number;
      now?: () => number;
      coingeckoDemoApiKey?: string;
    } = {},
  ) {}

  async getSolPrice(): Promise<PriceQuote> {
    const key = 'solana-price';
    const cached = this.getCached<PriceQuote>(key);
    if (cached) return cached;

    try {
      const headers: Record<string, string> = { accept: 'application/json' };
      if (this.options.coingeckoDemoApiKey) {
        headers['x-cg-demo-api-key'] = this.options.coingeckoDemoApiKey;
      }
      const json = await this.fetchJson<{
        solana?: { usd?: number; usd_24h_change?: number };
      }>(COINGECKO_SIMPLE_PRICE, { headers });
      const usd = json.solana?.usd;
      if (typeof usd !== 'number' || !Number.isFinite(usd)) {
        throw new Error('CoinGecko returned no SOL price');
      }
      const quote: PriceQuote = {
        price: usd,
        change24h: typeof json.solana?.usd_24h_change === 'number' ? json.solana.usd_24h_change : null,
        source: 'live',
      };
      this.setCached(key, quote);
      return quote;
    } catch {
      const fallback = snapshotSolQuote();
      this.setCached(key, fallback);
      return fallback;
    }
  }

  async getTokenPrices(mints: string[]): Promise<Record<string, PriceQuote | null>> {
    const uniqueMints = [...new Set(mints)];
    const output: Record<string, PriceQuote | null> = {};
    const missing: string[] = [];

    for (const mint of uniqueMints) {
      const cached = this.getCached<PriceQuote | null>(`token-price:${mint}`);
      if (cached !== undefined) {
        output[mint] = cached;
      } else {
        missing.push(mint);
      }
    }

    for (const batch of chunks(missing, BATCH_SIZE)) {
      let liveQuotes: Record<string, PriceQuote | null> | null = null;
      try {
        const url = `${GECKOTERMINAL_PRICE}/${batch.join(',')}?include_24hr_price_change=true`;
        const json = await this.fetchJson<{
          data?: {
            attributes?: {
              token_prices?: Record<string, string | number | null>;
              h24_price_change_percentage?: Record<string, string | number | null>;
            };
          };
        }>(url, { headers: { accept: 'application/json' } });
        const prices = json.data?.attributes?.token_prices ?? {};
        const changes = json.data?.attributes?.h24_price_change_percentage ?? {};
        liveQuotes = {};
        for (const mint of batch) {
          const rawPrice = prices[mint];
          const price = typeof rawPrice === 'number'
            ? rawPrice
            : typeof rawPrice === 'string' && rawPrice.trim() !== ''
              ? Number(rawPrice)
              : NaN;
          if (Number.isFinite(price)) {
            const rawChange = changes[mint];
            const change = typeof rawChange === 'number'
              ? rawChange
              : typeof rawChange === 'string' && rawChange.trim() !== ''
                ? Number(rawChange)
                : NaN;
            liveQuotes[mint] = {
              price,
              change24h: Number.isFinite(change) ? change : null,
              source: 'live',
            };
          } else {
            liveQuotes[mint] = snapshotTokenQuote(mint);
          }
        }
      } catch {
        liveQuotes = null;
      }

      for (const mint of batch) {
        const quote = liveQuotes?.[mint] ?? snapshotTokenQuote(mint);
        output[mint] = quote;
        this.setCached(`token-price:${mint}`, quote);
      }
    }

    return output;
  }

  async getTokenMetadata(mint: string): Promise<TokenMetadata> {
    const key = `token-info:${mint}`;
    const cached = this.getCached<TokenMetadata>(key);
    if (cached) return cached;

    let metadata: TokenMetadata | null = null;
    try {
      const json = await this.fetchJson<{
        data?: {
          attributes?: {
            name?: string;
            symbol?: string;
            image_url?: string;
          };
        };
      }>(`${GECKOTERMINAL_INFO}/${mint}/info`, { headers: { accept: 'application/json' } });
      const attributes = json.data?.attributes;
      if (attributes?.symbol || attributes?.name) {
        const fallback = shortMint(mint);
        metadata = {
          name: cleanTokenText(attributes.name || attributes.symbol, fallback, 60),
          symbol: cleanTokenText(attributes.symbol, fallback, 16),
          logoUrl: cleanImageUrl(attributes.image_url),
        };
      }
    } catch {
      metadata = snapshotTokenMetadata(mint);
    }

    const result = metadata ?? snapshotTokenMetadata(mint) ?? {
      name: shortMint(mint),
      symbol: shortMint(mint),
    };
    this.setCached(key, result);
    return result;
  }

  private getCached<T>(key: string): T | undefined {
    const now = (this.options.now ?? Date.now)();
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  private setCached<T>(key: string, value: T): void {
    const now = (this.options.now ?? Date.now)();
    this.cache.set(key, { value, expiresAt: now + (this.options.ttlMs ?? DEFAULT_TTL_MS) });
  }

  private async fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
    const retries = Math.min(this.options.retries ?? 1, 1);
    const baseDelayMs = this.options.baseDelayMs ?? 500;
    const fetchImpl = this.options.fetchImpl ?? fetch;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(10_000) });
        if (response.status === 429 && attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt));
          continue;
        }
        if (!response.ok) {
          throw new HttpError(response.status, `Price request failed with HTTP ${response.status}`);
        }
        return await response.json() as T;
      } catch (error) {
        lastError = error;
        if (error instanceof HttpError && error.status !== 429) break;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** attempt));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('Price request failed');
  }
}
