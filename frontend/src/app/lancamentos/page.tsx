'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  apiFetch,
  Categoria,
  extractList,
  FonteDestino,
  getAuthToken,
  Lancamento,
} from '@/lib/api';
import { lancamentoSchema } from '@/lib/schemas';
import { Input } from '@/components/atoms/Input';
import { Button } from '@/components/atoms/Button';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

export default function LancamentosPage() {
  const router = useRouter();
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [fontes, setFontes] = useState<FonteDestino[]>([]);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [tipo, setTipo] = useState<'saida' | 'entrada'>('saida');
  const [data, setData] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [categoriaId, setCategoriaId] = useState('');
  const [fonteId, setFonteId] = useState('');
  const [parcelas, setParcelas] = useState('1');
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function carregarDados() {
    const [txs, cats, fds] = await Promise.all([
      apiFetch<Lancamento[]>('/lancamentos').catch(() => []),
      apiFetch<Categoria[]>('/categorias').catch(() => []),
      apiFetch<FonteDestino[]>('/fontes-destinos').catch(() => []),
    ]);
    setLancamentos(extractList<Lancamento>(txs));
    setCategorias(extractList<Categoria>(cats));
    setFontes(extractList<FonteDestino>(fds));
  }

  useEffect(() => {
    if (!getAuthToken()) {
      router.push('/login');
      return;
    }
    carregarDados();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);

    const parsed = lancamentoSchema.safeParse({
      descricao,
      valor,
      tipo,
      data,
      categoria_id: categoriaId,
      fonte_destino_id: fonteId,
      total_parcelas: parcelas,
    });

    if (!parsed.success) {
      setErro(parsed.error.errors[0]?.message || 'Dados inválidos');
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/lancamentos', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setDescricao('');
      setValor('');
      setParcelas('1');
      await carregarDados();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao criar lançamento');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    setErro(null);
    try {
      await apiFetch(`/lancamentos/${id}`, { method: 'DELETE' });
      await carregarDados();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir lançamento');
    }
  }

  const formatBRL = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  return (
    <div className="flex flex-col gap-[40px] py-[27px]">
      <div>
        <span className="text-[10px] uppercase leading-[1.6]">MOVIMENTAÇÕES</span>
        <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
          Lançamentos
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-[10px] border border-ink p-[20px] md:grid-cols-3"
      >
        <Input
          label="Descrição"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Ex: Supermercado"
          required
        />
        <Input
          label="Valor (R$)"
          type="number"
          step="0.01"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="150.00"
          required
        />
        <Input
          label="Data"
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
          required
        />

        <div className="flex flex-col gap-[6px]">
          <label className="text-[10px] uppercase leading-[1.6]">Tipo</label>
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value as 'saida' | 'entrada')}
            className="border border-ink bg-bone px-[10px] py-[10px] text-[14px] text-ink focus:outline-none"
          >
            <option value="saida">Saída</option>
            <option value="entrada">Entrada</option>
          </select>
        </div>

        <div className="flex flex-col gap-[6px]">
          <label className="text-[10px] uppercase leading-[1.6]">Categoria</label>
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            className="border border-ink bg-bone px-[10px] py-[10px] text-[14px] text-ink focus:outline-none"
            required
          >
            <option value="">Selecione...</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome} ({c.tipo})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-[6px]">
          <label className="text-[10px] uppercase leading-[1.6]">Conta / Cartão</label>
          <select
            value={fonteId}
            onChange={(e) => setFonteId(e.target.value)}
            className="border border-ink bg-bone px-[10px] py-[10px] text-[14px] text-ink focus:outline-none"
            required
          >
            <option value="">Selecione...</option>
            {fontes.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome} ({f.tipo})
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Parcelas"
          type="number"
          min="1"
          max="48"
          value={parcelas}
          onChange={(e) => setParcelas(e.target.value)}
        />

        <div className="flex items-end md:col-span-2">
          <Button type="submit" fullWidth disabled={loading}>
            {loading ? 'Salvando...' : 'Registrar Lançamento'}
          </Button>
        </div>

        {erro && (
          <p role="alert" className="border border-ink p-[10px] text-[12px] md:col-span-3">
            {erro}
          </p>
        )}
      </form>

      <HairlineDivider />

      <div className="overflow-x-auto border border-ink">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-ink text-[10px] uppercase">
            <tr>
              <th className="p-[10px]">Data</th>
              <th className="p-[10px]">Descrição</th>
              <th className="p-[10px]">Tipo</th>
              <th className="p-[10px] text-right">Valor</th>
              <th className="p-[10px] text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {lancamentos.map((item) => (
              <tr key={item.id} className="border-b border-ink last:border-b-0">
                <td className="p-[10px]">{item.data?.slice(0, 10)}</td>
                <td className="p-[10px] font-medium">{item.descricao}</td>
                <td className="p-[10px] text-[10px] uppercase">{item.tipo}</td>
                <td className="p-[10px] text-right font-bold">{formatBRL(item.valor)}</td>
                <td className="p-[10px] text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="border border-ink px-[8px] py-[2px] text-[10px] uppercase hover:opacity-60"
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

