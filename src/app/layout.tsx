import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { withAuth } from '@workos-inc/authkit-nextjs';
import { isDemoMode } from '@/lib/demo';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { AppProviders } from '@/providers/AppProviders';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';
import { getDir } from '@/i18n/locales';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Wayfinder',
  description: 'Wayfinder: Create trackable Branch.io deeplinks and browse YouVersion content.',
  icons: {
    icon: '/favicon.svg',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Wayfinder',
  },
  applicationName: 'Wayfinder',
};

export const viewport: Viewport = {
  themeColor: '#FF3D4D',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Public demo: skip WorkOS (middleware bypassed). The client AuthProvider
  // supplies the demo user via NEXT_PUBLIC_DEMO_MODE.
  const auth = isDemoMode()
    ? ({ user: null } as Awaited<ReturnType<typeof withAuth>>)
    : await withAuth();
  const { accessToken: _accessToken, ...initialAuth } = auth;
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} dir={getDir(locale)} className={inter.variable} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AppProviders initialAuth={initialAuth}>{children}</AppProviders>
        </NextIntlClientProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
