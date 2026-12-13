import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './globals.css';
import '@clearweb/rails-ui/styles.css';

export const metadata: Metadata = {
  title: 'Book an appointment',
  description: 'Choose a service, a staff member and a time.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
