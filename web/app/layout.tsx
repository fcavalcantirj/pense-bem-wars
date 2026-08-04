import type { Metadata, Viewport } from 'next'
import { Space_Grotesk, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
})

/**
 * ⚠ Placeholder until the Vercel deploy assigns the real hostname.
 * Only OG/canonical URLs read this — the API hostname is a separate, permanent
 * string (api.pense-bem-wars.com) and is NOT derived from it, because that one
 * is compiled into firmware and can never move.
 */
const SITE = 'https://pense-bem-wars.vercel.app'

export const metadata: Metadata = {
  title: 'PENSE BEM // 2.0 — a 1988 toy, rebuilt on an ESP32',
  description:
    'The Brazilian learning handheld from 1988, rebuilt on a US$15 ESP32 board. It stores zero answers — it derives all 14,850 of them from two constants. Open source, offline-first, build it yourself.',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
  metadataBase: new URL(SITE),
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE,
    siteName: 'Pense Bem 2.0',
    title: 'PENSE BEM // 2.0 — a 1988 toy, rebuilt on an ESP32',
    description:
      'It stores zero answers. It derives all 14,850 of them from two constants — the same trick the original used to fit in 128 bytes of RAM. Open source, build it yourself for about US$15.',
    locale: 'pt_BR',
    alternateLocale: ['en_US'],
    images: [
      {
        url: '/opengraph-image.png',
        width: 1200,
        height: 630,
        alt: 'A LilyGO T-Display running the Pense Bem firmware',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PENSE BEM // 2.0 — a 1988 toy, rebuilt on an ESP32',
    description:
      'It stores zero answers. It derives all 14,850 of them from two constants. Open source, about US$15 of hardware.',
    images: ['/opengraph-image.png'],
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#211d18',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`bg-background ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased font-sans">{children}</body>
    </html>
  )
}
