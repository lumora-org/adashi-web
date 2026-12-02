import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/providers/providers';
import { PwaRegister } from '@/components/layout/pwa-register';

export const metadata: Metadata = {
  title: { default: 'Adashi — Grow together, transparently', template: '%s | Adashi' },
  description: 'Organise contributions, track payments, manage payout turns and keep transparent financial records for your Adashi group.',
  applicationName: 'Adashi',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Adashi' },
  icons: { icon: '/icons/icon.svg', apple: '/icons/icon-192.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#087F5B',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
        <PwaRegister />
      </body>
    </html>
  );
}
