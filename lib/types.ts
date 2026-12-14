export type PriceSource = 'live' | 'snapshot';

export interface PriceQuote {
  price: number;
  change24h: number | null;
  source: PriceSource;
}

export interface TokenMetadata {
  name: string;
  symbol: string;
  logoUrl?: string;
}

export interface Holding {
  kind: 'sol' | 'spl';
  mint?: string;
  name: string;
  symbol: string;
  logoUrl?: string;
  amount: number;
  decimals: number;
  usdPrice?: number;
  usdValue?: number;
  change24h?: number | null;
  priceSource?: PriceSource;
  possibleSpam?: boolean;
}

export interface UnpricedToken {
  mint: string;
  name: string;
  symbol: string;
  amount: number;
  reason: string;
  possibleSpam?: boolean;
}

export interface WalletExplanation {
  address: string;
  totalUsd: number;
  summary: string;
  holdings: Holding[];
  unpricedTokens: UnpricedToken[];
  tokenAccountCount: number;
  usedSnapshotPrices: boolean;
  generatedAt: string;
}
