import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import '@clearweb/rails-ui/styles.css';

export const metadata: Metadata = {
  title: {
    default: 'Appointment website',
    template: '%s · Appointment website',
  },
  description:
    'Explore services, book and manage appointments, or sign in to the staff workspace.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
