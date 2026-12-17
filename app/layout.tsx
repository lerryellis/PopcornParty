import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PopcornParty 🍿',
  description: 'Your movies. Your crew. Mics on.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <div className="grain" />
        {children}
      </body>
    </html>
  );
}
