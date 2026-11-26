'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, extractList, FonteDestino, getAuthToken } from '@/lib/api';
import { fonteDestinoSchema } from '@/lib/schemas';
import { Input } from '@/components/atoms/Input';
import { Button } from '@/components/atoms/Button';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

export default function FontesDestinosPage() {
  const router = useRouter();
  const [fontes, setFontes] = useState<FonteDestino[]>([]);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<'conta' | 'cartao_credito' | 'dinheiro' | 'outros'>('conta');
  const [diaFechamento, setDiaFechamento] = useState('');
  const [diaVencimento, setDiaVencimento] = useState('');
  const [limite, setLimite] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    const data = await apiFetch<unknown>('/fontes-destinos').catch(() => []);
    setFontes(extractList<FonteDestino>(data));
  }

  useEffect(() => {
    if (!getAuthToken()) {
      router.push('/login');
      return;
    }
    carregar();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const parsed = fonteDestinoSchema.safeParse({
      nome,
      tipo,
      dia_fechamento: diaFechamento || null,
      dia_vencimento: diaVencimento || null,
      limite: limite || null,
    });
    if (!parsed.success) {
      setErro(parsed.error.errors[0]?.message || 'Dados inválidos');
      return;
    }
    try {
      await apiFetch('/fontes-destinos', { method: 'POST', body: JSON.stringify(parsed.data) });
      setNome('');
      setDiaFechamento('');
      setDiaVencimento('');
      setLimite('');
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao criar conta/cartão');
    }
  }

  async function handleDelete(id: number) {
    setErro(null);
    try {
      await apiFetch(`/fontes-destinos/${id}`, { method: 'DELETE' });
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir conta/cartão');
    }
  }

  return (
    <div className="flex flex-col gap-[40px] py-[27px]">
      <div>
        <span className="text-[10px] uppercase leading-[1.6]">ORIGENS E MEIOS</span>
        <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
          Contas &amp; Cartões
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-[10px] border border-ink p-[20px] md:grid-cols-4"
      >
        <Input
          label="Nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex: Nubank"
          required
        />
        <div className="flex flex-col gap-[6px]">
          <label className="text-[10px] uppercase leading-[1.6]">Tipo</label>
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value as typeof tipo)}
            className="border border-ink bg-bone px-[10px] py-[10px] text-[14px]"
          >
            <option value="conta">Conta</option>
            <option value="cartao_credito">Cartão de Crédito</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="outros">Outros</option>
          </select>
        </div>
        <Input
          label="Dia Fechamento"
          type="number"
          min="1"
          max="31"
          value={diaFechamento}
          onChange={(e) => setDiaFechamento(e.target.value)}
          placeholder="Opcional"
        />
        <Input
          label="Dia Vencimento"
          type="number"
          min="1"
          max="31"
          value={diaVencimento}
          onChange={(e) => setDiaVencimento(e.target.value)}
          placeholder="Opcional"
        />
        <Input
          label="Limite (R$)"
          type="number"
          step="0.01"
          min="0"
          value={limite}
          onChange={(e) => setLimite(e.target.value)}
          placeholder="Obrigatório p/ cartão"
        />
        <div className="md:col-span-4">
          <Button type="submit" fullWidth>
            Adicionar Conta / Cartão
          </Button>
        </div>
        {erro && <p className="text-[12px] md:col-span-4">{erro}</p>}
      </form>

      <HairlineDivider />

      <div className="grid grid-cols-1 gap-[10px] md:grid-cols-3">
        {fontes.map((f) => (
          <div key={f.id} className="flex items-start justify-between border border-ink p-[20px]">
            <div>
              <span className="text-[10px] uppercase">{f.tipo.replace('_', ' ')}</span>
              <p className="mt-[6px] text-[18px] font-bold">{f.nome}</p>
              {f.tipo === 'cartao_credito' && (
                <p className="mt-[6px] text-[10px]">
                  Fecha dia {f.dia_fechamento ?? '-'} · Vence dia {f.dia_vencimento ?? '-'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleDelete(f.id)}
              className="border border-ink px-[8px] py-[4px] text-[10px] uppercase hover:opacity-60"
            >
              Excluir
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

