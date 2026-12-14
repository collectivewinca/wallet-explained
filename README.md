# My Wallet, Explained

A plain-English explainer for any public Solana wallet: paste an address and see what it holds, what it is worth, and what moved today. Prices come from CoinGecko and GeckoTerminal. Read-only: no signing, no transactions, no funded wallet.

Built for the CoinGecko x Superteam "Long Tail" hackathon, Consumer Apps track, under Free Intelligence (VE Lab). The judging question behind the design is: could someone new to crypto use it without help?

![Home screen](docs/screenshots/01-home.png)

## What it does

- Accepts any public Solana mainnet address and validates it before making network calls.
- Optionally connects to Phantom only to read the public key. The app never asks for a signature and never creates or sends a transaction.
- Reads SOL balance and SPL token accounts from Solana mainnet RPC, including both the Token and Token-2022 programs.
- Prices SOL through CoinGecko and SPL tokens through GeckoTerminal.
- Shows one template-based plain-English summary, then simple rows for each priced token.
- Lists tokens whose price is unavailable instead of silently counting them as zero.
- Flags likely spam or airdrop tokens as "possible spam" and keeps them behind a hidden-tokens toggle rather than deleting them.
- Includes two demo wallet buttons for a quick try.
- Credits CoinGecko and GeckoTerminal wherever prices are shown.

Nothing is stored in a database. There are no accounts, swaps, payments, transaction history, profit/loss calculations, outbound messages, registrations, or submissions.

## Screenshots

| Home | Wallet result | Friendly validation |
| --- | --- | --- |
| ![Home screen](docs/screenshots/01-home.png) | ![Wallet result](docs/screenshots/02-wallet-result.png) | ![Friendly validation error](docs/screenshots/03-friendly-error.png) |

Mobile layout:

![Mobile wallet result](docs/screenshots/04-mobile-result.png)

## Setup

Requires Node.js 22 or newer and npm.

```bash
npm install
npm run build
npm start
```

Then open `http://localhost:3000`. To use another port:

```bash
PORT=3100 npm start
```

For development:

```bash
npm run dev
```

Checks:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Environment variables

Copy `.env.example` if you want to override either value. Both are optional; the app works with neither set.

```bash
cp .env.example .env.local
```

- `COINGECKO_DEMO_API_KEY` — optional CoinGecko Demo API key. When present, the server sends it as the `x-cg-demo-api-key` header for the CoinGecko SOL price request.
- `SOLANA_RPC_URL` — optional Solana mainnet JSON-RPC endpoint. When empty, the app uses `https://api.mainnet.solana.com`.

Never commit real keys. `.env` and `.env*.local` are gitignored.

## How Coingecko API is used

SOL is priced server-side with CoinGecko's keyless simple price endpoint:

```text
GET https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true
```

If `COINGECKO_DEMO_API_KEY` is set, it is sent only as the `x-cg-demo-api-key` header on this request. The app does not use `api.coingecko.com/onchain` and does not require a CoinGecko key.

SPL token prices come from GeckoTerminal's keyless Solana simple token price endpoint:

```text
GET https://api.geckoterminal.com/api/v2/simple/networks/solana/token_price/{comma-separated mints}?include_24hr_price_change=true
```

Token names, symbols, and logos come from:

```text
GET https://api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}/info
```

The price adapter batches up to 30 token mints per GeckoTerminal price request. Responses are cached in server memory for 60 seconds. Failed, timed-out, or rate-limited requests are retried once with backoff; after that, the app uses the committed fallback snapshot at `data/price-snapshot.json` when the token is included there. Snapshot-backed values are labelled "cached prices" in the interface. Tokens outside both live pricing and the snapshot remain in the explanation as "price unavailable" under "Tokens we could not price". Unknown unpriced tokens and zero-value token balances are flagged as possible spam and hidden until the reader chooses "Show hidden tokens".

The snapshot was captured from the public APIs on 14 Dec 2026 and exists only as a reliability fallback. It is not a live price source.

## How Solana is used

The app makes read-only Solana mainnet JSON-RPC calls:

1. `getBalance` for SOL lamports, converted to SOL.
2. `getTokenAccountsByOwner` with `encoding: "jsonParsed"` for the Token program `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`.
3. `getTokenAccountsByOwner` with `encoding: "jsonParsed"` for the Token-2022 program `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`.

Duplicate token accounts for the same mint are merged before display. To avoid overloading keyless public price APIs on very large wallets, the app attempts pricing for the first 50 merged token mints returned by RPC and marks additional tokens as unpriced.

Phantom support uses the wallet provider's `connect()` call only. It reads the public key and never calls signing or transaction methods.

## Project structure

```text
app/                    Next.js App Router UI and API route
components/             Client-side wallet lookup and result display
lib/                    Address validation, Solana RPC, pricing adapter, summary templates
data/price-snapshot.json Committed cached-price fallback
tests/                  Vitest unit tests and fixtures
docs/screenshots/       Screenshots used in this README
```

## Notes for judges

The product is deliberately narrow: it answers one beginner question in plain English. The user does not need to know what an RPC, mint, token program, or signature is. Technical details stay here in the README rather than in the main interface. Network failures are shown as a friendly retry message; raw provider or RPC error text stays in server logs only.
