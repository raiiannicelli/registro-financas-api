'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, setAuthToken } from '@/lib/api';
import { loginSchema } from '@/lib/schemas';
import { Input } from '@/components/atoms/Input';
import { Button } from '@/components/atoms/Button';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';

interface LoginResponse {
  token: string;
  usuario: { id: number; nome: string; email: string };
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [errors, setErrors] = useState<{ email?: string; senha?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    const parsed = loginSchema.safeParse({ email, senha });
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors({
        email: fieldErrors.email?.[0],
        senha: fieldErrors.senha?.[0],
      });
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setAuthToken(res.token);
      router.push('/dashboard');
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Falha ao autenticar' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[480px] py-[40px]">
      <span className="text-[10px] uppercase leading-[1.6]">AUTENTICAÇÃO</span>
      <h1 className="mt-[6px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
        Entrar no Sistema
      </h1>
      <HairlineDivider className="my-[20px]" />

      <form onSubmit={handleSubmit} className="flex flex-col gap-[20px]" noValidate>
        <Input
          label="E-mail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="seu@email.com"
          error={errors.email}
          required
        />
        <Input
          label="Senha"
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="••••••"
          error={errors.senha}
          required
        />

        {errors.form && (
          <p role="alert" className="border border-ink p-[10px] text-[12px] font-medium">
            {errors.form}
          </p>
        )}

        <Button type="submit" fullWidth disabled={loading}>
          {loading ? 'Autenticando...' : 'Entrar'}
        </Button>
      </form>

      <p className="mt-[20px] text-[14px]">
        Ainda não possui conta?{' '}
        <Link href="/cadastro" className="underline underline-offset-4">
          Criar conta
        </Link>
      </p>

      <div className="mt-[27px] border-t border-ink pt-[20px]">
        <span className="text-[10px] uppercase leading-[1.6]">ACESSO RAPIDO (PERFIS SEED)</span>
        <div className="mt-[10px] grid grid-cols-1 gap-[10px] sm:grid-cols-2">
          <Button
            type="button"
            onClick={() => {
              setEmail('demo@financas.com');
              setSenha('123456');
            }}
          >
            Perfil Demo
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEmail('admin@financas.com');
              setSenha('123456');
            }}
          >
            Perfil Admin
          </Button>
        </div>
      </div>
    </div>
  );
}

