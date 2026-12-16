import { describe, expect, it } from 'vitest';
import { validateSolanaAddress } from '@/lib/address';

describe('validateSolanaAddress', () => {
  it('accepts a valid base58 32-byte Solana address', () => {
    const result = validateSolanaAddress('vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg');
    expect(result.ok).toBe(true);
  });

  it('rejects an empty address with a friendly error', () => {
    const result = validateSolanaAddress('   ');
    expect(result).toEqual({ ok: false, error: 'Paste a Solana address first.' });
  });

  it('rejects non-base58 characters before decoding', () => {
    const result = validateSolanaAddress('0OIl-invalid');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('does not look like a Solana address');
  });

  it('rejects base58 strings that are not 32 bytes', () => {
    const result = validateSolanaAddress('abc');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('wrong length');
  });
});
