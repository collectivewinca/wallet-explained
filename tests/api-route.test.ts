import { describe, expect, it, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/explain/route';
import { explainWallet } from '@/lib/explain';

vi.mock('@/lib/explain', () => ({
  explainWallet: vi.fn(),
}));

const validAddress = 'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg';

describe('GET /api/explain', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns a friendly network error without leaking raw provider failure text', async () => {
    vi.mocked(explainWallet).mockRejectedValue(new Error('fetch failed'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const request = new NextRequest(`http://localhost/api/explain?address=${validAddress}`);

    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toBe("Couldn't reach the Solana network or price service right now. Please try again in a minute.");
    expect(body.error).not.toContain('fetch failed');
    expect(consoleError).toHaveBeenCalledWith('Wallet explanation failed', expect.any(Error));
  });
});
