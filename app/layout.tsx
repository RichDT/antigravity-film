import type { Metadata, Viewport } from 'next'
import { Big_Shoulders, Fraunces, IBM_Plex_Mono, Wix_Madefor_Text } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SiteHeader, SiteFooter } from '@/components/site-header'
import { ServicePauseBanner } from '@/components/ServicePauseBanner'
import './globals.css'

// Admit One type, as on the original share card: Big Shoulders at its display
// optical size for titles and grades, IBM Plex Mono for labels and cards, and
// the wide, roomy Wix Madefor Text for passages read on the page itself and the top menu (font-reading).
// Rich's reviews alone are set in Fraunces, a softer, more personal serif (font-review).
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

const wixText = Wix_Madefor_Text({
  subsets: ["latin", "latin-ext"],
  style: ['normal', 'italic'],
  variable: '--font-wix-text',
  display: 'swap',
});

// Only film pages with an opened review use it, so it isn't preloaded everywhere.
const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.richpicks.app'),
  title: 'Rich Picks | Film Awards',
  description: 'A curated showcase of the finest films across decades, featuring personal picks for top 10 films of each year and comprehensive award category selections.',
  // './' is the address of the page being served
  alternates: { canonical: './' },
  // Link previews: each page's own title and description, over one shared picture
  openGraph: { siteName: 'Rich Picks', type: 'website', url: './', locale: 'en_US', images: [{ url: '/brand/link-preview.png', width: 1200, height: 630, alt: 'Rich Picks' }] },
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: [
      { url: '/icon-stepped-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/icon-stepped.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon-stepped.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#4b2428',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${bigShoulders.variable} ${plexMono.variable} ${wixText.variable} ${fraunces.variable} font-sans antialiased`}>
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
