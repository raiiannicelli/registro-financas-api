'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, extractList, getAuthToken, SaudeFinanceira } from '@/lib/api';
import { StatBlock } from '@/components/molecules/StatBlock';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

interface RelatorioItem {
  nome?: string;
  categoria?: string;
  categoria_nome?: string;
  fonte_destino?: string;
  tipo?: string;
  total?: number;
  entradas?: number;
  saidas?: number;
  saldo?: number;
}

export default function SaudeFinanceiraPage() {
  const router = useRouter();
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7));
  const [saude, setSaude] = useState<SaudeFinanceira | null>(null);
  const [porCategoria, setPorCategoria] = useState<RelatorioItem[]>([]);
  const [porFonte, setPorFonte] = useState<RelatorioItem[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!getAuthToken()) {
      router.push('/login');
      return;
    }

    const [ano, m] = mes.split('-').map(Number);
    const ultimoDia = new Date(ano, m, 0).getDate();
    const inicio = `${mes}-01`;
    const fim = `${mes}-${String(ultimoDia).padStart(2, '0')}`;

    Promise.all([
      apiFetch<SaudeFinanceira>(`/saude-financeira?mes=${mes}`),
      apiFetch<unknown>(`/relatorios/por-categoria?inicio=${inicio}&fim=${fim}`).catch(() => []),
      apiFetch<unknown>(`/relatorios/por-fonte-destino?inicio=${inicio}&fim=${fim}`).catch(() => []),
    ])
      .then(([data, cats, fds]) => {
        setSaude(data);
        setPorCategoria(extractList<RelatorioItem>(cats));
        setPorFonte(extractList<RelatorioItem>(fds));
        setErro(null);
      })
      .catch((err) => setErro(err instanceof Error ? err.message : 'Erro ao carregar diagnóstico'));
  }, [mes, router]);

  const formatBRL = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  return (
    <div className="flex flex-col gap-[40px] py-[27px]">
      <div className="flex flex-wrap items-end justify-between gap-[20px]">
        <div>
          <span className="text-[10px] uppercase leading-[1.6]">INTELIGÊNCIA ANALÍTICA</span>
          <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            Saúde Financeira
          </h1>
        </div>
        <input
          type="month"
          value={mes}
          onChange={(e) => setMes(e.target.value)}
          className="border border-ink bg-bone px-[10px] py-[6px] text-[14px]"
        />
      </div>

      <HairlineDivider />

      {erro && (
        <p role="alert" className="border border-ink p-[10px] text-[12px]">
          {erro}
        </p>
      )}

      {saude && (
        <div className="flex flex-col gap-[20px]">
          <div className="grid grid-cols-1 gap-[10px] md:grid-cols-3">
            <StatBlock
              label="Receitas"
              value={formatBRL(saude.indicadores.taxaPoupanca.rendaTotal)}
            />
            <StatBlock
              label="Despesas"
              value={formatBRL(saude.indicadores.taxaPoupanca.despesasTotais)}
            />
            <StatBlock
              label="Saldo Poupado"
              value={formatBRL(saude.indicadores.taxaPoupanca.saldoPoupado)}
              caption={`Score: ${saude.scoreSaudeFinanceira}/100 · ${saude.indicadores.taxaPoupanca.classificacao}`}
            />
          </div>
          {saude.alertas && saude.alertas.length > 0 && (
            <div className="flex flex-col gap-[10px] border border-ink p-[20px]">
              <span className="text-[10px] uppercase">ALERTAS E RECOMENDAÇÕES</span>
              {saude.alertas.map((a, i) => (
                <p key={i} className="text-[14px] leading-[1.2]">
                  [{a.nivel.toUpperCase()}] {a.mensagem}
                </p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-[20px] md:grid-cols-2">
            <div className="border border-ink p-[20px]">
              <span className="text-[10px] uppercase">POR CATEGORIA</span>
              {porCategoria.length === 0 ? (
                <p className="mt-[10px] text-[14px]">Sem movimentações no período.</p>
              ) : (
                <ul className="mt-[10px] flex flex-col gap-[6px] text-[14px]">
                  {porCategoria.map((item, i) => (
                    <li key={i} className="flex justify-between border-b border-ink pb-[4px] last:border-b-0">
                      <span>{item.categoria_nome || item.categoria || item.nome}</span>
                      <span className="font-bold">{formatBRL(item.total ?? item.saidas ?? item.entradas ?? 0)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border border-ink p-[20px]">
              <span className="text-[10px] uppercase">POR CONTA / CARTÃO</span>
              {porFonte.length === 0 ? (
                <p className="mt-[10px] text-[14px]">Sem movimentações no período.</p>
              ) : (
                <ul className="mt-[10px] flex flex-col gap-[6px] text-[14px]">
                  {porFonte.map((item, i) => (
                    <li key={i} className="flex justify-between border-b border-ink pb-[4px] last:border-b-0">
                      <span>{item.fonte_destino || item.nome}</span>
                      <span className="font-bold">
                        {formatBRL(item.saldo ?? item.total ?? 0)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

