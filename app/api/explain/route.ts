import { NextRequest, NextResponse } from 'next/server';
import { explainWallet } from '@/lib/explain';
import { validateSolanaAddress } from '@/lib/address';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get('address') ?? '';
  const validation = validateSolanaAddress(address);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const explanation = await explainWallet(validation.address);
    return NextResponse.json(explanation, {
      headers: { 'cache-control': 'no-store' },
    });
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Something went wrong while reading this wallet.';
    const message = rawMessage.startsWith('Solana RPC')
      ? 'Solana is busy right now. Please try again in a moment.'
      : rawMessage;
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
