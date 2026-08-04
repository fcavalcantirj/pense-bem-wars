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

export const metadata: Metadata = {
  metadataBase: new URL('https://pense-bem-wars.com'),
  title: 'PENSE BEM // 2.0 — a 1988 toy, rebuilt on an ESP32',
  description:
    'It stores zero answers. It derives all 14,850 of them from two constants — the same trick the original used to fit in 128 bytes of RAM. Open source, build it yourself for about US$15.',
  openGraph: {
    type: 'website',
    url: 'https://pense-bem-wars.com',
    siteName: 'Pense Bem 2.0',
    title: 'PENSE BEM // 2.0 — a 1988 toy, rebuilt on an ESP32',
    description:
      'It stores zero answers. It derives all 14,850 of them from two constants. Open source, about US$15 of hardware.',
    images: [{ url: '/opengraph-image.png', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PENSE BEM // 2.0 — a 1988 toy, rebuilt on an ESP32',
    description:
      'It stores zero answers. It derives all 14,850 of them from two constants.',
    images: ['/opengraph-image.png'],
  },
  /* ⚠ NO `icons` BLOCK ON PURPOSE. app/icon.svg, app/favicon.ico and
     app/apple-icon.png are App Router file conventions — Next.js emits the
     <link> tags itself, and it also serves /favicon.ico, which used to 404.
     Declaring `icons` here would OVERRIDE those conventions and is how the old
     v0 placeholders stayed wired up. The light/dark pair is gone deliberately:
     the mark carries its own dark tile, so it reads on either browser chrome. */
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
      <body className="antialiased font-sans">
        {children}
      </body>
    </html>
  )
}
