import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Oswald, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans-body',
  display: 'swap',
});

const oswald = Oswald({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-oswald',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#09090b',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Lobo game — Tajne Akta Neo-Noir',
  description:
    'Mroczna gra śledcza i imprezowa neo-noir bez kart dla 1–12 graczy (PL). Tryb Solo, Pass & Play i pokoje sieciowe Firebase.',
  manifest: './manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Lobo game',
  },
  icons: {
    icon: './icon',
    apple: './apple-icon',
  },
  openGraph: {
    title: 'Lobo game — Tajne Akta Neo-Noir',
    description: 'Gra śledcza i imprezowa bez kart dla 1–12 graczy po polsku.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lobo game — Tajne Akta Neo-Noir',
    description: 'Gra śledcza i imprezowa bez kart dla 1–12 graczy po polsku.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pl"
      data-theme="prl"
      className={`${plusJakartaSans.variable} ${oswald.variable} ${jetBrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="min-h-dvh bg-[var(--bg)] text-[var(--ink)] antialiased">
        {children}
      </body>
    </html>
  );
}
