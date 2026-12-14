import { validateSolanaAddress } from './address';
import { PricingAdapter, shortMint } from './pricing';
import { fetchWalletBalances } from './solana';
import { isLikelySpamToken } from './spam';
import { buildWalletSummary } from './summary';
import type { Holding, UnpricedToken, WalletExplanation } from './types';

const MAX_TOKENS_TO_PRICE = 50;
const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';

let sharedAdapter: PricingAdapter | undefined;

function getSharedAdapter(): PricingAdapter {
  if (!sharedAdapter) {
    sharedAdapter = new PricingAdapter({
      coingeckoDemoApiKey: process.env.COINGECKO_DEMO_API_KEY || undefined,
    });
  }
  return sharedAdapter;
}

async function mapPool<T, U>(items: T[], size: number, worker: (item: T) => Promise<U>): Promise<U[]> {
  const results: U[] = new Array(items.length);
  let index = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current]);
    }
  }));
  return results;
}

export async function explainWallet(inputAddress: string, adapter = getSharedAdapter()): Promise<WalletExplanation> {
  const validation = validateSolanaAddress(inputAddress);
  if (!validation.ok) throw new Error(validation.error);
  const address = validation.address;

  const balances = await fetchWalletBalances(address);
  const solQuote = await adapter.getSolPrice();
  const holdings: Holding[] = [];
  const unpricedTokens: UnpricedToken[] = [];
  let usedSnapshotPrices = solQuote.source === 'snapshot';

  if (balances.solAmount > 0) {
    holdings.push({
      kind: 'sol',
      name: 'Solana',
      symbol: 'SOL',
      amount: balances.solAmount,
      decimals: 9,
      usdPrice: solQuote.price,
      usdValue: balances.solAmount * solQuote.price,
      change24h: solQuote.change24h,
      priceSource: solQuote.source,
    });
  }

  const tokensToPrice = balances.splTokens.slice(0, MAX_TOKENS_TO_PRICE);
  const skippedTokens = balances.splTokens.slice(MAX_TOKENS_TO_PRICE);
  for (const token of skippedTokens) {
    unpricedTokens.push({
      mint: token.mint,
      name: shortMint(token.mint),
      symbol: shortMint(token.mint),
      amount: token.amount,
      reason: 'too many tokens to price safely',
    });
  }

  const quotes = await adapter.getTokenPrices(tokensToPrice.map((token) => token.mint));
  const metadata = await mapPool(tokensToPrice, 6, (token) => adapter.getTokenMetadata(token.mint));
  const metadataByMint = new Map(tokensToPrice.map((token, index) => [token.mint, metadata[index]]));

  for (const token of tokensToPrice) {
    const fetchedMetadata = metadataByMint.get(token.mint) ?? { name: shortMint(token.mint), symbol: shortMint(token.mint) };
    const tokenMetadata = token.mint === WRAPPED_SOL_MINT
      ? { ...fetchedMetadata, name: 'Wrapped SOL', symbol: 'wSOL' }
      : fetchedMetadata;
    const quote = quotes[token.mint];
    if (!quote) {
      unpricedTokens.push({
        mint: token.mint,
        name: tokenMetadata.name,
        symbol: tokenMetadata.symbol,
        amount: token.amount,
        reason: 'price unavailable',
        possibleSpam: isLikelySpamToken({ mint: token.mint, amount: token.amount, metadata: tokenMetadata }),
      });
      continue;
    }
    usedSnapshotPrices = usedSnapshotPrices || quote.source === 'snapshot';
    holdings.push({
      kind: 'spl',
      mint: token.mint,
      name: tokenMetadata.name,
      symbol: tokenMetadata.symbol,
      logoUrl: tokenMetadata.logoUrl,
      amount: token.amount,
      decimals: token.decimals,
      usdPrice: quote.price,
      usdValue: token.amount * quote.price,
      change24h: quote.change24h,
      priceSource: quote.source,
      possibleSpam: isLikelySpamToken({ mint: token.mint, amount: token.amount, metadata: tokenMetadata, usdPrice: quote.price }),
    });
  }

  holdings.sort((a, b) => (b.usdValue ?? 0) - (a.usdValue ?? 0));
  const totalUsd = holdings.reduce((sum, holding) => sum + (holding.usdValue ?? 0), 0);

  return {
    address,
    totalUsd,
    summary: buildWalletSummary(holdings, totalUsd),
    holdings,
    unpricedTokens,
    tokenAccountCount: balances.tokenAccountCount,
    usedSnapshotPrices,
    generatedAt: new Date().toISOString(),
  };
}
