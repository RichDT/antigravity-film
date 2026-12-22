import type { Metadata, Viewport } from 'next'
import { Big_Shoulders, IBM_Plex_Mono, IBM_Plex_Serif } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SiteHeader, SiteFooter } from '@/components/site-header'
import { ServicePauseBanner } from '@/components/ServicePauseBanner'
import './globals.css'

// Admit One type, as on the original share card: Big Shoulders at its display
// optical size for titles and grades, IBM Plex Mono for labels and cards, and its
// companion IBM Plex Serif for passages read on the page itself (font-reading).
const bigShoulders = Big_Shoulders({
  subsets: ["latin", "latin-ext"],
  weight: 'variable',
  axes: ['opsz'],
  variable: '--font-big-shoulders',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-plex-mono',
  display: 'swap',
});

const plexSerif = IBM_Plex_Serif({
  subsets: ["latin", "latin-ext"],
  weight: ['400', '600'],
  style: ['normal', 'italic'],
  variable: '--font-plex-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Rich Picks | Film Awards',
  description: 'A curated showcase of the finest films across decades, featuring personal picks for top 10 films of each year and comprehensive award category selections.',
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
}

export const viewport: Viewport = {
  themeColor: '#3a1418',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${bigShoulders.variable} ${plexMono.variable} ${plexSerif.variable} font-sans antialiased`}>
        <div className="relative flex min-h-screen flex-col">
          <SiteHeader />
          <ServicePauseBanner />
          <main className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </div>
        <Analytics />
      </body>
    </html>
  )
}
