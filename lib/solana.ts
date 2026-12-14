import { validateSolanaAddress } from './address';

export const DEFAULT_SOLANA_RPC_URL = 'https://api.mainnet.solana.com';
export const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export interface RawSplHolding {
  mint: string;
  amount: number;
  decimals: number;
}

export interface WalletBalances {
  solAmount: number;
  splTokens: RawSplHolding[];
  tokenAccountCount: number;
}

interface RpcResponse<T> {
  result?: T;
  error?: { message?: string };
}

async function rpcCall<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 'wallet-explained', method, params }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    throw new Error(`Solana RPC returned HTTP ${response.status}`);
  }
  const json = await response.json() as RpcResponse<T>;
  if (json.error || json.result === undefined) {
    throw new Error(json.error?.message || 'Solana RPC returned no result');
  }
  return json.result;
}

interface TokenAccountsResult {
  value: Array<{
    account?: {
      data?: {
        parsed?: {
          info?: {
            mint?: string;
            tokenAmount?: {
              amount?: string;
              decimals?: number;
              uiAmount?: number | null;
            };
          };
        };
      };
    };
  }>;
}

function readTokenAmount(account: TokenAccountsResult['value'][number]): RawSplHolding | null {
  const info = account.account?.data?.parsed?.info;
  const mint = info?.mint;
  const tokenAmount = info?.tokenAmount;
  const decimals = tokenAmount?.decimals;
  if (!mint || typeof decimals !== 'number') return null;
  const rawAmount = Number(tokenAmount?.amount ?? '0');
  const amount = typeof tokenAmount?.uiAmount === 'number'
    ? tokenAmount.uiAmount
    : rawAmount / 10 ** decimals;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { mint, amount, decimals };
}

export function mergeSplHoldings(holdings: RawSplHolding[]): RawSplHolding[] {
  const merged = new Map<string, RawSplHolding>();
  for (const holding of holdings) {
    const existing = merged.get(holding.mint);
    if (existing) {
      existing.amount += holding.amount;
    } else {
      merged.set(holding.mint, { ...holding });
    }
  }
  return [...merged.values()];
}

export async function fetchWalletBalances(
  inputAddress: string,
  rpcUrl = process.env.SOLANA_RPC_URL || DEFAULT_SOLANA_RPC_URL,
): Promise<WalletBalances> {
  const validation = validateSolanaAddress(inputAddress);
  if (!validation.ok) throw new Error(validation.error);
  const address = validation.address;

  const balanceResult = await rpcCall<{ value: number }>(rpcUrl, 'getBalance', [address]);
  const accountResults = await Promise.all(
    [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID].map((programId) =>
      rpcCall<TokenAccountsResult>(rpcUrl, 'getTokenAccountsByOwner', [
        address,
        { programId },
        { encoding: 'jsonParsed' },
      ]),
    ),
  );

  const rawTokens = accountResults.flatMap((result) => result.value.map(readTokenAmount).filter(Boolean) as RawSplHolding[]);
  const tokenAccountCount = accountResults.reduce((count, result) => count + result.value.length, 0);
  return {
    solAmount: balanceResult.value / 1_000_000_000,
    splTokens: mergeSplHoldings(rawTokens),
    tokenAccountCount,
  };
}
