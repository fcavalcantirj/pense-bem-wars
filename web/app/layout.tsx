import type { Metadata, Viewport } from 'next'
import { Space_Grotesk, JetBrains_Mono } from 'next/font/google'
import { GoogleAnalytics } from '@next/third-parties/google'
import './globals.css'

/**
 * ⚠ THE MEASUREMENT ID IS PUBLIC BY DESIGN. A GA4 id ships in the client bundle
 * on every site that uses it — it identifies a property, it is not a credential.
 * It is written here rather than in an env var so there is one obvious place to
 * find it, and nothing about it needs protecting.
 */
const GA_ID = 'G-SPBLW9WS6E'

/**
 * ⚠ PRODUCTION ONLY. Vercel builds a deployment for every push, and every
 * preview would otherwise report into the same property as the real site —
 * so the launch-day numbers would include my own deploy checks. `localhost`
 * would too. NEXT_PUBLIC_VERCEL_ENV is set by Vercel to production | preview |
 * development and is exposed to the browser.
 *
 * ⚠ Fails CLOSED: if the variable is missing for any reason, analytics simply
 * does not load. Missing data is recoverable; polluted data is not, because
 * nothing afterwards can separate a real visitor from a preview hit.
 */
const analyticsEnabled = process.env.NEXT_PUBLIC_VERCEL_ENV === 'production'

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
        {analyticsEnabled && <GoogleAnalytics gaId={GA_ID} />}
      </body>
    </html>
  )
}
