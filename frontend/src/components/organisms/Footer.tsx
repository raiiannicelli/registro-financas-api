import React from 'react';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

export function Footer() {
  return (
    <footer className="mt-[80px] w-full bg-bone px-[20px] pb-[27px]">
      <div className="mx-auto max-w-[1200px]">
        <HairlineDivider className="mb-[20px]" />
        <div className="grid grid-cols-1 gap-[20px] text-[10px] font-normal leading-[1.6] text-ink md:grid-cols-3">
          <div>
            <p className="font-bold uppercase">FINANCAS.API</p>
            <p>Gestão financeira pessoal, controle de faturas e análise mensal.</p>
          </div>
          <div>
            <p className="font-bold uppercase">FUNCIONALIDADES</p>
            <p>Lançamentos · Previsão de Faturas · Regra 50/30/20</p>
          </div>
          <div>
            <p className="font-bold uppercase">SEGURANÇA</p>
            <p>Acesso autenticado e dados isolados por conta.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

