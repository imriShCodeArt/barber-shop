import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import '@clearweb/rails-ui/styles.css';
import { getMessages } from '@/app/_lib/i18n';
import { getLocale, textDirection } from '@/app/_lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const m = getMessages(locale).meta;
  return {
    title: { default: m.defaultTitle, template: m.titleTemplate },
    description: m.description,
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const locale = await getLocale();
  const dir = textDirection(locale);
  return (
    <html lang={locale} dir={dir}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
