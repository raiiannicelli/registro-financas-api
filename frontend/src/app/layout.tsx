import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/organisms/Navbar';
import { Footer } from '@/components/organisms/Footer';

export const metadata: Metadata = {
  title: 'FINANCAS.API — Gestão Financeira Editorial',
  description: 'Controle financeiro pessoal, motor de faturas e saúde analítica.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-bone font-sans text-ink antialiased">
        <Navbar />
        <main className="mx-auto min-h-[70vh] max-w-[1200px] px-[20px]">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}

