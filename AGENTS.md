# AGENTS

- Work on a branch and open a PR into main. Never push to main. Merges need Alet's yes.
- Read-only Solana mainnet data only: no signing, no transactions, no funded wallets.
- Never commit API keys; use `.env.example` with empty values.
- Credit CoinGecko / GeckoTerminal wherever their data is shown.
- Keep README, CHANGELOG and AGENTS updated with every change. No invented numbers or claims.
- User-facing network failures must use friendly retry copy; raw RPC/provider errors stay in server-side logs only.
- Likely spam or airdrop tokens must be labelled and hidden behind an explicit toggle, never silently dropped.
- Price lookup retries are limited to one backoff retry; unavailable prices must not fail the whole wallet explanation.
- No outbound messages, registrations or submissions.
- Preserve the README / CHANGELOG / AGENTS triad when changing behavior, setup, APIs, limits, or reliability behavior.
- Tests must not use live network calls; use fixtures or injected fetches.
- Do not add accounts, databases, swaps, payments, signing, transaction history, PnL, outbound messaging, registrations, or submissions without explicit instruction.
