import snapshotData from '@/data/price-snapshot.json';
import type { PriceQuote, TokenMetadata } from './types';

interface SnapshotToken extends TokenMetadata {
  price: number;
  change24h: number | null;
}

export interface PriceSnapshot {
  updatedAt: string;
  source: string;
  solana: {
    price: number;
    change24h: number | null;
  };
  tokens: Record<string, SnapshotToken>;
}

export const priceSnapshot = snapshotData as PriceSnapshot;

export function snapshotSolQuote(): PriceQuote {
  return {
    price: priceSnapshot.solana.price,
    change24h: priceSnapshot.solana.change24h,
    source: 'snapshot',
  };
}

export function snapshotTokenQuote(mint: string): PriceQuote | null {
  const token = priceSnapshot.tokens[mint];
  if (!token) return null;
  return { price: token.price, change24h: token.change24h, source: 'snapshot' };
}

export function snapshotTokenMetadata(mint: string): TokenMetadata | null {
  const token = priceSnapshot.tokens[mint];
  if (!token) return null;
  return { name: token.name, symbol: token.symbol, logoUrl: token.logoUrl };
}
