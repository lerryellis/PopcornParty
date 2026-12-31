import type { Metadata } from 'next';
import { Figtree, Teko } from 'next/font/google';
import { FxProvider } from '@/components/fx/Fx';
import './globals.css';

const teko = Teko({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-teko' });
const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree' });

export const metadata: Metadata = {
  title: 'PopcornParty 🍿',
  description: 'Your movies. Your crew. Mics on.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${teko.variable} ${figtree.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <FxProvider>{children}</FxProvider>
      </body>
    </html>
  );
}
