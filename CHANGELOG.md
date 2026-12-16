# Changelog

## Unreleased
- 2026-12-15: Treated null GeckoTerminal token prices as unavailable instead of zero, allowing snapshot fallback or explicit unpriced labelling.
- 2026-12-15: Expanded the hidden-token toggle to reveal all unpriced hidden tokens instead of leaving entries beyond the first eight inaccessible.
- 2026-12-15: Replaced raw network failure text with a friendly retry message, logging the underlying RPC or price error only server-side.
- 2026-12-15: Flagged unknown unpriced tokens and zero-value token balances as possible spam, with hidden tokens preserved behind an explicit show/hide toggle.
- 2026-12-15: Kept batched token price lookups resilient by limiting retries to one backoff attempt and showing unavailable prices per token instead of failing the wallet explanation.
- 2026-12-15: Updated the dev-only vitest dependency to 5.1.2, clearing the dependency audit findings without changing runtime dependencies.
- 2026-12-14: Corrected portfolio movement math for mixed gains/losses and qualified movement copy when only part of the wallet has 24h movement data.
- 2026-12-14: Built the first working MVP: Next.js wallet lookup, read-only SOL/SPL/Token-2022 balances, CoinGecko and GeckoTerminal pricing, cached-price fallback, plain-English summary, Phantom connect-only button, demo wallets, validation errors, tests, docs, and screenshots.
- 2026-12-14: Repository created with README, CHANGELOG and AGENTS.
