import type { Metadata, Viewport } from 'next';
import { Nunito_Sans } from 'next/font/google';
import './globals.css';

const nunito = Nunito_Sans({ subsets: ['latin'], variable: '--font-nunito-sans', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Glifz Analytics', template: '%s · Glifz Analytics' },
  description: 'Private analytics for Glifz sites.',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={nunito.variable}>
      <body className="min-h-dvh" suppressHydrationWarning>{children}</body>
    </html>
  );
}
