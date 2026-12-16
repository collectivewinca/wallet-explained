import bs58 from 'bs58';

export type AddressValidation =
  | { ok: true; address: string }
  | { ok: false; error: string };

export function validateSolanaAddress(input: string): AddressValidation {
  const address = input.trim();
  if (!address) {
    return { ok: false, error: 'Paste a Solana address first.' };
  }
  if (/\s/.test(address)) {
    return { ok: false, error: 'That address has a space in it. Paste only the wallet address.' };
  }
  if (address.length > 64) {
    return { ok: false, error: 'That address is too long. A Solana wallet address is usually 32 to 44 characters.' };
  }
  if (!/^[1-9A-HJ-NP-Za-km-z]+$/.test(address)) {
    return { ok: false, error: 'That does not look like a Solana address. Solana addresses use letters and numbers, but not 0, O, I, or l.' };
  }
  try {
    const decoded = bs58.decode(address);
    if (decoded.length !== 32) {
      return { ok: false, error: 'That address is the wrong length. A Solana wallet address is 32 bytes long.' };
    }
    return { ok: true, address };
  } catch {
    return { ok: false, error: 'That does not look like a valid Solana address. Check for a missing or extra character.' };
  }
}
