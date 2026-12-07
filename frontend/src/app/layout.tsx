import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { TopNav } from '@/components/layout/TopNav';

export const metadata: Metadata = {
  title: 'RythuKitchen — Farm-to-Kitchen Direct Sourcing Hub',
  description:
    'Connecting local farmers in Namburu, Mangalagiri, Tenali & Guntur directly with restaurants, hostels, and kitchens with zero middlemen.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-organic-mesh min-h-screen antialiased pb-12">
        <AuthProvider>
          <TopNav />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
