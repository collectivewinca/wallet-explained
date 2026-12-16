'use client';

import { FormEvent, useState } from 'react';
import type { Holding, WalletExplanation } from '@/lib/types';
import { displayedUnpricedTokens, visibleTokens } from '@/lib/spam';

const DEMO_ADDRESSES = [
  {
    label: 'Demo wallet A',
    address: 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
  },
  {
    label: 'Demo wallet B',
    address: '8opHzTAnfzRpPEx21XtnrVTX28YQuCpAjcn1PczScKh',
  },
];

type PhantomProvider = {
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
};

function formatMoney(value: number | undefined): string {
  if (value === undefined) return '—';
  if (value >= 1000) return `$${Math.round(value).toLocaleString('en-US')}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(4)}`;
}

function formatAmount(value: number): string {
  if (value >= 1000) return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (value >= 1) return value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  return value.toLocaleString('en-US', { maximumSignificantDigits: 4 });
}

function formatMove(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'unknown';
  if (Math.abs(value) < 0.1) return 'under 0.1% today';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}% today`;
}

function TokenIcon({ holding }: { holding: Holding }) {
  if (holding.logoUrl) {
    // Token logos come from user-specific token metadata with arbitrary remote hosts.
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="token-icon" src={holding.logoUrl} alt="" loading="lazy" />;
  }
  return <span className="token-icon token-icon-fallback">{holding.symbol.slice(0, 1)}</span>;
}

function Attribution() {
  return (
    <p className="attribution">
      Price data by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">CoinGecko</a> and{' '}
      <a href="https://www.geckoterminal.com" target="_blank" rel="noreferrer">GeckoTerminal</a>.
    </p>
  );
}

export default function WalletExplainer() {
  const [address, setAddress] = useState('');
  const [result, setResult] = useState<WalletExplanation | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [phantomMessage, setPhantomMessage] = useState('');
  const [showHiddenTokens, setShowHiddenTokens] = useState(false);

  const shownHoldings = result ? visibleTokens(result.holdings, showHiddenTokens) : [];
  const shownUnpricedTokens = result ? visibleTokens(result.unpricedTokens, showHiddenTokens) : [];
  const hiddenTokenCount = result
    ? result.holdings.filter((holding) => holding.possibleSpam).length + result.unpricedTokens.filter((token) => token.possibleSpam).length
    : 0;

  async function explain(addressToExplain: string) {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch(`/api/explain?address=${encodeURIComponent(addressToExplain)}`, {
        cache: 'no-store',
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error || 'We could not read that wallet.');
      }
      setResult(json);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not read that wallet.');
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void explain(address);
  }

  async function connectPhantom() {
    setPhantomMessage('');
    const provider = (window as Window & { solana?: PhantomProvider }).solana;
    if (!provider) {
      setPhantomMessage('Phantom was not found in this browser. You can still paste any public address.');
      return;
    }
    try {
      const response = await provider.connect();
      const connectedAddress = response.publicKey.toString();
      setAddress(connectedAddress);
      void explain(connectedAddress);
    } catch {
      setPhantomMessage('Connection was cancelled. Nothing was signed or sent.');
    }
  }

  return (
    <main>
      <section className="hero">
        <div className="eyebrow">Read-only Solana wallet explainer</div>
        <h1>My Wallet, Explained</h1>
        <p className="hero-copy">
          Paste any public Solana address and get a simple answer: what is in the wallet, what it is worth,
          and what moved today. No account. No signing. No transactions.
        </p>
      </section>

      <section className="lookup-card" aria-labelledby="lookup-title">
        <h2 id="lookup-title">Look at a wallet</h2>
        <form onSubmit={onSubmit}>
          <label htmlFor="wallet-address">Solana wallet address</label>
          <div className="input-row">
            <input
              id="wallet-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Paste a public Solana address"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit" disabled={loading}>
              {loading ? 'Reading…' : 'Explain it'}
            </button>
          </div>
        </form>
        <div className="quick-actions" aria-label="Demo and wallet connection options">
          {DEMO_ADDRESSES.map((demo) => (
            <button
              key={demo.address}
              className="secondary"
              type="button"
              disabled={loading}
              onClick={() => {
                setAddress(demo.address);
                void explain(demo.address);
              }}
            >
              {demo.label}
            </button>
          ))}
          <button className="secondary" type="button" disabled={loading} onClick={() => void connectPhantom()}>
            Connect Phantom
          </button>
        </div>
        <p className="safety-note">Connect only means connect. This app never asks you to sign or send anything.</p>
        {phantomMessage ? <p className="notice">{phantomMessage}</p> : null}
        {error ? <div className="error" role="alert">{error}</div> : null}
      </section>

      {loading ? (
        <section className="result-card loading-card" aria-live="polite">
          <div className="spinner" />
          <p>Reading the wallet and checking prices…</p>
        </section>
      ) : null}

      {result ? (
        <section className="results" aria-live="polite">
          <div className="result-card summary-card">
            <div className="summary-topline">
              <span>Plain-English summary</span>
              {result.usedSnapshotPrices ? <span className="cached-badge">cached prices</span> : <span className="live-badge">live prices</span>}
            </div>
            <p className="summary-text">{result.summary}</p>
            <dl className="facts">
              <div>
                <dt>Wallet</dt>
                <dd>{result.address.slice(0, 4)}…{result.address.slice(-4)}</dd>
              </div>
              <div>
                <dt>Priced value</dt>
                <dd>{formatMoney(result.totalUsd)}</dd>
              </div>
              <div>
                <dt>Token accounts</dt>
                <dd>{result.tokenAccountCount}</dd>
              </div>
            </dl>
            <Attribution />
          </div>

          <div className="result-card">
            <h2>What is in it?</h2>
            {shownHoldings.length > 0 ? (
              <div className="holding-list">
                {shownHoldings.map((holding) => (
                  <div className="holding-row" key={holding.mint ?? 'sol'}>
                    <div className="token-name">
                      <TokenIcon holding={holding} />
                      <div>
                        <strong>{holding.symbol}</strong>
                        <span>{holding.name}</span>
                        {holding.possibleSpam ? <span className="spam-badge">possible spam</span> : null}
                      </div>
                    </div>
                    <div className="holding-numbers">
                      <strong>{formatMoney(holding.usdValue)}</strong>
                      <span>{formatAmount(holding.amount)} {holding.symbol}</span>
                    </div>
                    <div className="holding-move">
                      <span>{formatMove(holding.change24h)}</span>
                      {holding.priceSource === 'snapshot' ? <small>cached price</small> : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p>{hiddenTokenCount > 0 ? 'No priced tokens are shown while hidden tokens are collapsed.' : 'No priced SOL or tokens were found in this wallet.'}</p>
            )}
            {hiddenTokenCount > 0 ? (
              <button className="secondary hidden-toggle" type="button" onClick={() => setShowHiddenTokens((current) => !current)}>
                {showHiddenTokens ? 'Hide hidden tokens' : `Show hidden tokens (${hiddenTokenCount})`}
              </button>
            ) : null}
            <Attribution />
          </div>

          {result.unpricedTokens.length > 0 ? (
            <div className="result-card unpriced-card">
              <h2>Tokens we could not price</h2>
              <p>
                {result.unpricedTokens.length} token{result.unpricedTokens.length === 1 ? '' : 's'} did not have a live or cached price,
                so {result.unpricedTokens.length === 1 ? 'it is' : 'they are'} not included in the total.
              </p>
              <ul>
                {displayedUnpricedTokens(shownUnpricedTokens, showHiddenTokens).map((token) => (
                  <li key={token.mint}>
                    {formatAmount(token.amount)} {token.symbol}{' '}
                    <span>({token.possibleSpam ? 'possible spam; ' : ''}{token.reason})</span>
                  </li>
                ))}
              </ul>
              {!showHiddenTokens && shownUnpricedTokens.length > 8 ? <p>And {shownUnpricedTokens.length - 8} more.</p> : null}
              {shownUnpricedTokens.length === 0 && hiddenTokenCount > 0 ? <p>All unpriced tokens are currently hidden.</p> : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <footer>
        <Attribution />
        <p>Solana data is read directly from public mainnet RPC. Nothing is signed, sent, or stored.</p>
      </footer>
    </main>
  );
}
