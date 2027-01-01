import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { SmoothScrollProvider } from '@/components/motion/SmoothScrollProvider';
import ToastContainer from '@/components/ui/ToastContainer';

export const metadata: Metadata = {
  title: 'Fit&Flash — Kinetic Streetwear Drops & 3D Fit Studio',
  description:
    'Transactional 10-minute stock locks, interactive 3D fit visualization with heuristic fit estimates, Local Vault return-routing prototype, and Merchant Ops telemetry.',
  keywords: ['streetwear', 'flash drop', '3d fit studio', 'local vault', 'zero oversell'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Nunito:wght@300;400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-carbon text-creamText min-h-screen selection:bg-neonAcid selection:text-black antialiased cyber-grid">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#CCFF00] focus:text-black focus:font-mono focus:text-xs focus:font-bold"
        >
          Skip to main content
        </a>
        <AppProvider>
          <SmoothScrollProvider>
            {children}
            <ToastContainer />
          </SmoothScrollProvider>
        </AppProvider>
      </body>
    </html>
  );
}
