'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, extractList, getAuthToken, Lancamento, SaudeFinanceira, Usuario } from '@/lib/api';
import { StatBlock } from '@/components/molecules/StatBlock';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';
import { Button } from '@/components/atoms/Button';

export default function DashboardPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [saude, setSaude] = useState<SaudeFinanceira | null>(null);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!getAuthToken()) {
      router.push('/login');
      return;
    }

    const mesAtual = new Date().toISOString().slice(0, 7);

    Promise.all([
      apiFetch<Usuario>('/auth/me'),
      apiFetch<SaudeFinanceira>(`/saude-financeira?mes=${mesAtual}`).catch(() => null),
      apiFetch<Lancamento[]>('/lancamentos').catch(() => []),
    ])
      .then(([user, health, txs]) => {
        setUsuario(user);
        setSaude(health);
        setLancamentos(extractList<Lancamento>(txs).slice(0, 5));
      })
      .catch((err) => {
        setErro(err instanceof Error ? err.message : 'Erro ao carregar painel');
      });
  }, [router]);

  const formatBRL = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  return (
    <div className="flex flex-col gap-[40px] py-[27px]">
      <section className="flex flex-wrap items-end justify-between gap-[20px]">
        <div>
          <span className="text-[10px] uppercase leading-[1.6]">VISÃO GERAL</span>
          <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            {usuario ? `Olá, ${usuario.nome}` : 'Carregando...'}
          </h1>
        </div>
        <Link href="/lancamentos">
          <Button>Novo Lançamento</Button>
        </Link>
      </section>

      {erro && (
        <p role="alert" className="border border-ink p-[10px] text-[12px] font-medium">
          {erro}
        </p>
      )}

      <section className="grid grid-cols-1 gap-[10px] md:grid-cols-3">
        <StatBlock
          label="Receitas do Mês"
          value={formatBRL(saude?.indicadores?.taxaPoupanca?.rendaTotal ?? 0)}
          caption="Competência atual"
        />
        <StatBlock
          label="Despesas do Mês"
          value={formatBRL(saude?.indicadores?.taxaPoupanca?.despesasTotais ?? 0)}
          caption="Competência atual"
        />
        <StatBlock
          label="Saldo Poupado"
          value={formatBRL(saude?.indicadores?.taxaPoupanca?.saldoPoupado ?? 0)}
          caption={
            saude
              ? `Score: ${saude.scoreSaudeFinanceira}/100 · ${saude.indicadores.taxaPoupanca.classificacao}`
              : 'Balanço mensal'
          }
        />
      </section>

      <HairlineDivider />

      <section className="flex flex-col gap-[20px]">
        <div className="flex items-center justify-between">
          <h2 className="text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            Últimos Lançamentos
          </h2>
          <Link href="/lancamentos" className="text-[14px] underline underline-offset-4">
            Ver todos
          </Link>
        </div>

        {lancamentos.length === 0 ? (
          <p className="border border-ink p-[20px] text-[14px]">
            Nenhum lançamento registrado ainda.
          </p>
        ) : (
          <div className="overflow-x-auto border border-ink">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-ink text-[10px] uppercase">
                <tr>
                  <th className="p-[10px]">Data</th>
                  <th className="p-[10px]">Descrição</th>
                  <th className="p-[10px]">Tipo</th>
                  <th className="p-[10px] text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {lancamentos.map((item) => (
                  <tr key={item.id} className="border-b border-ink last:border-b-0">
                    <td className="p-[10px]">{item.data?.slice(0, 10)}</td>
                    <td className="p-[10px] font-medium">{item.descricao}</td>
                    <td className="p-[10px] uppercase text-[10px]">{item.tipo}</td>
                    <td className="p-[10px] text-right font-bold">
                      {item.tipo === 'saida' ? '- ' : '+ '}
                      {formatBRL(item.valor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

