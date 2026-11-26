export interface Usuario {
  id: number;
  nome: string;
  email: string;
  cpf?: string;
}

export interface Categoria {
  id: number;
  nome: string;
  tipo: 'entrada' | 'saida';
}

export interface FonteDestino {
  id: number;
  nome: string;
  tipo: 'conta' | 'cartao_credito' | 'dinheiro' | 'outros';
  dia_fechamento?: number | null;
  dia_vencimento?: number | null;
  limite?: number | null;
}

export interface Lancamento {
  id: number;
  descricao: string;
  valor: number;
  tipo: 'entrada' | 'saida';
  data: string;
  categoria_id: number;
  categoria_nome?: string;
  fonte_destino_id: number;
  fonte_destino_nome?: string;
  parcela_atual?: number;
  total_parcelas?: number;
}

export interface FaturaItem {
  id: number;
  descricao: string;
  valor: number;
  data: string;
  parcela_atual: number;
  total_parcelas: number;
}

export interface FaturaMensal {
  referencia: string;
  total: number;
  itens: FaturaItem[];
}

export interface CartaoFaturas {
  cartao_id: number;
  nome: string;
  dia_fechamento: number;
  dia_vencimento: number;
  limite: number;
  limiteUtilizado: number;
  limiteDisponivel: number;
  faturas: FaturaMensal[];
}

export interface SaudeFinanceira {
  competenciaAnalisada: string;
  scoreSaudeFinanceira: number;
  indicadores: {
    taxaPoupanca: {
      rendaTotal: number;
      despesasTotais: number;
      saldoPoupado: number;
      percentual: number;
      classificacao: string;
    };
  };
  alertas?: Array<{ nivel: string; indicador: string; mensagem: string }>;
}

const TOKEN_COOKIE = 'financas_auth_token';

export function setAuthToken(token: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; path=/; max-age=86400; SameSite=Lax`;
}

export function getAuthToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^| )${TOKEN_COOKIE}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export function clearAuthToken(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object') {
    for (const val of Object.values(data as Record<string, unknown>)) {
      if (Array.isArray(val)) return val as T[];
    }
  }
  return [];
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { erro?: string; message?: string };

  if (!res.ok) {
    throw new Error(data.erro || data.message || `Erro HTTP ${res.status}`);
  }

  return data;
}

