'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, setAuthToken } from '@/lib/api';
import { cadastroSchema } from '@/lib/schemas';
import { Input } from '@/components/atoms/Input';
import { Button } from '@/components/atoms/Button';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

interface CadastroResponse {
  token?: string;
  usuario?: { id: number; nome: string; email: string };
}

export default function CadastroPage() {
  const router = useRouter();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    const parsed = cadastroSchema.safeParse({ nome, email, cpf, senha });
    if (!parsed.success) {
      const fe = parsed.error.flatten().fieldErrors;
      setErrors({
        nome: fe.nome?.[0],
        email: fe.email?.[0],
        cpf: fe.cpf?.[0],
        senha: fe.senha?.[0],
      });
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<CadastroResponse>('/auth/cadastro', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      if (res.token) {
        setAuthToken(res.token);
        router.push('/dashboard');
      } else {
        router.push('/login');
      }
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Erro ao cadastrar' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[480px] py-[40px]">
      <span className="text-[10px] uppercase leading-[1.6]">REGISTRO</span>
      <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
        Criar Nova Conta
      </h1>
      <HairlineDivider className="my-[20px]" />

      <form onSubmit={handleSubmit} className="flex flex-col gap-[20px]" noValidate>
        <Input
          label="Nome completo"
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          error={errors.nome}
          required
        />
        <Input
          label="E-mail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          required
        />
        <Input
          label="CPF"
          type="text"
          value={cpf}
          onChange={(e) => setCpf(e.target.value)}
          placeholder="000.000.000-00"
          error={errors.cpf}
          required
        />
        <Input
          label="Senha"
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          error={errors.senha}
          required
        />

        {errors.form && (
          <p role="alert" className="border border-ink p-[10px] text-[12px] font-medium">
            {errors.form}
          </p>
        )}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? 'Criando conta...' : 'Cadastrar'}
        </Button>
      </form>

      <p className="mt-[20px] text-[14px]">
        Já possui conta?{' '}
        <Link href="/login" className="underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </div>
  );
}

