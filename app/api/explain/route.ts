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
    console.error('Wallet explanation failed', error);
    return NextResponse.json(
      { error: "Couldn't reach the Solana network or price service right now. Please try again in a minute." },
      { status: 502 },
    );
  }
}
