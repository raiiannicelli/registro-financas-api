'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, CartaoFaturas, extractList, getAuthToken } from '@/lib/api';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

export default function FaturasPage() {
  const router = useRouter();
  const [cartoes, setCartoes] = useState<CartaoFaturas[]>([]);
  const [meses, setMeses] = useState(3);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!getAuthToken()) {
      router.push('/login');
      return;
    }

    apiFetch<unknown>(`/relatorios/faturas?meses=${meses}`)
      .then((data) => setCartoes(extractList<CartaoFaturas>(data)))
      .catch((err) => setErro(err instanceof Error ? err.message : 'Erro ao carregar faturas'));
  }, [meses, router]);

  const formatBRL = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  return (
    <div className="flex flex-col gap-[40px] py-[27px]">
      <div className="flex flex-wrap items-end justify-between gap-[20px]">
        <div>
          <span className="text-[10px] uppercase leading-[1.6]">MOTOR DE FATURAS</span>
          <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            Previsão de Faturas
          </h1>
        </div>
        <div className="flex items-center gap-[10px]">
          <label htmlFor="meses-select" className="text-[10px] uppercase">
            Horizonte:
          </label>
          <select
            id="meses-select"
            value={meses}
            onChange={(e) => setMeses(Number(e.target.value))}
            className="border border-ink bg-bone px-[10px] py-[6px] text-[14px]"
          >
            <option value={3}>3 meses</option>
            <option value={6}>6 meses</option>
            <option value={12}>12 meses</option>
          </select>
        </div>
      </div>

      <HairlineDivider />

      {erro && (
        <p role="alert" className="border border-ink p-[10px] text-[12px]">
          {erro}
        </p>
      )}

      {cartoes.length === 0 ? (
        <p className="border border-ink p-[20px] text-[14px]">
          Nenhum cartão de crédito cadastrado ou fatura prevista para o período.
        </p>
      ) : (
        <div className="flex flex-col gap-[27px]">
          {cartoes.map((cartao) => (
            <section key={cartao.cartao_id} className="flex flex-col gap-[10px] border border-ink p-[20px]">
              <div className="flex flex-wrap items-baseline justify-between gap-[10px]">
                <h2 className="text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
                  {cartao.nome}
                </h2>
                <span className="text-[10px] uppercase">
                  Fecha dia {cartao.dia_fechamento} · Vence dia {cartao.dia_vencimento} · Limite Disponível:{' '}
                  {formatBRL(cartao.limiteDisponivel)} / {formatBRL(cartao.limite)}
                </span>
              </div>

              <div className="mt-[10px] grid grid-cols-1 gap-[10px] md:grid-cols-3">
                {cartao.faturas.map((fatura) => (
                  <div key={fatura.referencia} className="flex flex-col gap-[8px] border border-ink p-[10px]">
                    <span className="text-[10px] uppercase">FATURA {fatura.referencia}</span>
                    <p className="text-[18px] font-bold">{formatBRL(fatura.total)}</p>
                    <span className="text-[10px]">
                      {fatura.itens.length} {fatura.itens.length === 1 ? 'lançamento' : 'lançamentos'}
                    </span>
                    {fatura.itens.length > 0 && (
                      <ul className="mt-[6px] flex flex-col gap-[4px] border-t border-ink pt-[6px] text-[12px]">
                        {fatura.itens.map((item) => (
                          <li key={item.id} className="flex justify-between gap-[6px]">
                            <span className="truncate">
                              {item.descricao} ({item.parcela_atual}/{item.total_parcelas})
                            </span>
                            <span className="font-medium">{formatBRL(item.valor)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
