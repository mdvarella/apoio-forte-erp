import type { Metadata, Viewport } from 'next';
import { Providers } from '@/components/providers';
import { ServiceWorkerRegistration } from '@/components/sw-register';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'APOIO FORTE ERP', template: '%s · APOIO FORTE ERP' },
  description: 'Gestão de locação de veículos, máquinas e equipamentos.',
  applicationName: 'APOIO FORTE ERP',
  robots: { index: false, follow: false },
  // iOS: abre em tela cheia quando adicionado à Tela de Início.
  appleWebApp: { capable: true, title: 'Apoio Forte', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0B1F33' },
    { media: '(prefers-color-scheme: dark)', color: '#070F1A' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
