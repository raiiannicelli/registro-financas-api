'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, Categoria, extractList, getAuthToken } from '@/lib/api';
import { categoriaSchema } from '@/lib/schemas';
import { Input } from '@/components/atoms/Input';
import { Button } from '@/components/atoms/Button';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

export default function CategoriasPage() {
  const router = useRouter();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<'saida' | 'entrada'>('saida');
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    const data = await apiFetch<unknown>('/categorias').catch(() => []);
    setCategorias(extractList<Categoria>(data));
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
    const parsed = categoriaSchema.safeParse({ nome, tipo });
    if (!parsed.success) {
      setErro(parsed.error.errors[0]?.message || 'Dados inválidos');
      return;
    }
    try {
      await apiFetch('/categorias', { method: 'POST', body: JSON.stringify(parsed.data) });
      setNome('');
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao criar categoria');
    }
  }

  async function handleDelete(id: number) {
    setErro(null);
    try {
      await apiFetch(`/categorias/${id}`, { method: 'DELETE' });
      await carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao excluir categoria');
    }
  }

  return (
    <div className="flex flex-col gap-[40px] py-[27px]">
      <div>
        <span className="text-[10px] uppercase leading-[1.6]">CLASSIFICAÇÃO</span>
        <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
          Categorias
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-[10px] border border-ink p-[20px] md:grid-cols-3"
      >
        <Input
          label="Nome da Categoria"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex: Alimentação"
          required
        />
        <div className="flex flex-col gap-[6px]">
          <label className="text-[10px] uppercase leading-[1.6]">Tipo</label>
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value as 'saida' | 'entrada')}
            className="border border-ink bg-bone px-[10px] py-[10px] text-[14px]"
          >
            <option value="saida">Saída</option>
            <option value="entrada">Entrada</option>
          </select>
        </div>
        <div className="flex items-end">
          <Button type="submit" fullWidth>
            Adicionar Categoria
          </Button>
        </div>
        {erro && <p className="text-[12px] md:col-span-3">{erro}</p>}
      </form>

      <HairlineDivider />

      <div className="grid grid-cols-1 gap-[10px] md:grid-cols-3">
        {categorias.map((c) => (
          <div key={c.id} className="flex items-start justify-between border border-ink p-[20px]">
            <div>
              <span className="text-[10px] uppercase">{c.tipo}</span>
              <p className="mt-[6px] text-[18px] font-bold">{c.nome}</p>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(c.id)}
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

