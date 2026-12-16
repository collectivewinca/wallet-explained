import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'My Wallet, Explained',
  description: 'A plain-English, read-only explainer for any public Solana wallet.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
