import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  senha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
});

export const cadastroSchema = z.object({
  nome: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().email('E-mail inválido'),
  cpf: z.string().min(11, 'CPF inválido').max(14, 'CPF inválido'),
  senha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
});

export const categoriaSchema = z.object({
  nome: z.string().min(2, 'Nome obrigatório'),
  tipo: z.enum(['entrada', 'saida']),
});

export const fonteDestinoSchema = z.object({
  nome: z.string().min(2, 'Nome obrigatório'),
  tipo: z.enum(['conta', 'cartao_credito', 'dinheiro', 'outros']),
  dia_fechamento: z.coerce.number().int().min(1).max(31).optional().nullable(),
  dia_vencimento: z.coerce.number().int().min(1).max(31).optional().nullable(),
  limite: z.coerce.number().min(0).optional().nullable(),
});

export const lancamentoSchema = z.object({
  descricao: z.string().min(2, 'Descrição obrigatória'),
  valor: z.coerce.number().positive('Valor deve ser maior que zero'),
  tipo: z.enum(['entrada', 'saida']),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (YYYY-MM-DD)'),
  categoria_id: z.coerce.number().int().positive('Selecione uma categoria'),
  fonte_destino_id: z.coerce.number().int().positive('Selecione uma conta ou cartão'),
  total_parcelas: z.coerce.number().int().min(1).max(48).default(1),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CadastroInput = z.infer<typeof cadastroSchema>;
export type CategoriaInput = z.infer<typeof categoriaSchema>;
export type FonteDestinoInput = z.infer<typeof fonteDestinoSchema>;
export type LancamentoInput = z.infer<typeof lancamentoSchema>;

