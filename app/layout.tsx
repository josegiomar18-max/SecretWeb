// ============================================================================
// app/layout.tsx — Layout raíz de la aplicación
// ============================================================================

import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: {
    default: 'Secret Gift — Organiza tu Amigo Secreto',
    template: '%s | Secret Gift',
  },
  description:
    'Organiza intercambios de regalos de forma segura y anónima. Crea tu evento, invita a tus amigos y descubre a tu amigo secreto.',
  keywords: [
    'amigo secreto',
    'intercambio de regalos',
    'secret santa',
    'regalo navidad',
    'sorteo amigo secreto',
    'peru',
  ],
  authors: [{ name: 'Secret Gift' }],
  openGraph: {
    type: 'website',
    locale: 'es_PE',
    siteName: 'Secret Gift',
    title: 'Secret Gift — Organiza tu Amigo Secreto',
    description:
      'Organiza intercambios de regalos de forma segura y anónima.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#047857',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={inter.variable}>
      <body className="min-h-screen flex flex-col">
        <Suspense
          fallback={
            <header className="sticky top-0 z-40 bg-white/90 border-b border-emerald-900/10 h-16" />
          }
        >
          <Navbar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
