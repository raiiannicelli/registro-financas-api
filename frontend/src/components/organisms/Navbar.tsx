'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearAuthToken, getAuthToken } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Visão Geral' },
  { href: '/lancamentos', label: 'Lançamentos' },
  { href: '/faturas', label: 'Faturas' },
  { href: '/categorias', label: 'Categorias' },
  { href: '/fontes-destinos', label: 'Contas & Cartões' },
  { href: '/saude-financeira', label: 'Saúde' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage = pathname === '/login' || pathname === '/cadastro' || pathname === '/';

  function handleLogout() {
    clearAuthToken();
    router.push('/login');
  }

  return (
    <header className="w-full bg-bone px-[20px] py-[20px]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-[10px]">
        <Link
          href={getAuthToken() ? '/dashboard' : '/'}
          className="text-[14px] font-bold tracking-[-0.02em] text-ink"
        >
          FINANCAS.API
        </Link>

        <nav aria-label="Navegação principal" className="flex flex-wrap items-center gap-[10px]">
          {!isAuthPage ? (
            <>
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-[6px] text-[14px] font-medium leading-[1.2] text-ink transition-opacity hover:opacity-60 ${
                    pathname === item.href ? 'underline underline-offset-4' : ''
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={handleLogout}
                className="ml-[10px] border border-ink px-[10px] py-[4px] text-[14px] font-medium text-ink hover:opacity-60"
              >
                Sair
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-[6px] text-[14px] font-medium leading-[1.2] text-ink hover:opacity-60"
              >
                Entrar
              </Link>
              <Link
                href="/cadastro"
                className="border border-ink px-[10px] py-[4px] text-[14px] font-medium leading-[1.2] text-ink hover:opacity-60"
              >
                Criar Conta
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

