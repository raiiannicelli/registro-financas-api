import Link from 'next/link';
import { HairlineDivider } from '@/components/atoms/HairlineDivider';
import { Button } from '@/components/atoms/Button';

export default function HomePage() {
  return (
    <div className="flex flex-col gap-[80px] py-[27px]">
      {/* Monumental Display Headline — Waka Waka */}
      <section className="flex flex-col gap-[20px]">
        <h1 className="overflow-hidden text-[clamp(64px,16vw,220px)] font-bold leading-[0.82] tracking-[-0.09em] text-ink">
          FINANCAS
        </h1>
        <p className="max-w-[600px] text-[18px] font-normal leading-[1.2] tracking-[-0.02em] text-ink">
          Controle exato de entradas, saídas, faturas de cartão de crédito e saúde
          financeira em um único lugar.
        </p>
        <div className="flex flex-wrap gap-[10px] pt-[10px]">
          <Link href="/login">
            <Button>Acessar Painel</Button>
          </Link>
          <Link href="/cadastro">
            <Button>Criar Nova Conta</Button>
          </Link>
        </div>
      </section>

      <HairlineDivider />

      <section className="grid grid-cols-1 gap-[20px] md:grid-cols-3">
        <div className="border border-ink p-[20px]">
          <span className="text-[10px] uppercase leading-[1.6]">01 / MOTOR DE FATURAS</span>
          <h2 className="mt-[10px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            Parcelamentos &amp; Fechamento
          </h2>
          <p className="mt-[10px] text-[14px] leading-[1.2]">
            Projeção automática de faturas futuras respeitando o dia de fechamento e vencimento de cada cartão.
          </p>
        </div>
        <div className="border border-ink p-[20px]">
          <span className="text-[10px] uppercase leading-[1.6]">02 / FLUXO DE CAIXA</span>
          <h2 className="mt-[10px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            Receitas &amp; Despesas
          </h2>
          <p className="mt-[10px] text-[14px] leading-[1.2]">
            Registro preciso por competência, categorias personalizadas e múltiplas fontes e destinos.
          </p>
        </div>
        <div className="border border-ink p-[20px]">
          <span className="text-[10px] uppercase leading-[1.6]">03 / DIAGNÓSTICO</span>
          <h2 className="mt-[10px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em]">
            Saúde Financeira
          </h2>
          <p className="mt-[10px] text-[14px] leading-[1.2]">
            Indicadores mensais de poupança, equilíbrio orçamentário e recomendações objetivas.
          </p>
        </div>
      </section>
    </div>
  );
}

