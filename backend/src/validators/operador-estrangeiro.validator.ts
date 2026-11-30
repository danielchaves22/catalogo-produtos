// backend/src/validators/operador-estrangeiro.validator.ts - CORRIGIDO
import { z } from 'zod';
import { ValidationError } from '../types/validation-error';
import { customValidations, isValidCPFOrCNPJ, normalizarCpfCnpj } from '../utils/validation';

export function operadorBrasileiro(paisCodigo: string): boolean {
  return paisCodigo.trim().toUpperCase() === 'BR';
}

const erroCpfCnpj = 'CPF/CNPJ do operador inválido';

function cpfCnpjDoOperadorValido({ paisCodigo, tin }: { paisCodigo?: string; tin?: string | null }): boolean {
  return !paisCodigo || !operadorBrasileiro(paisCodigo) || !tin?.trim() || isValidCPFOrCNPJ(tin).valid;
}

export function normalizarIdentificacaoOperador(paisCodigo: string, tin: unknown): string | null | undefined {
  if (tin === undefined || tin === null) return tin;
  if (typeof tin === 'string' && cpfCnpjDoOperadorValido({ paisCodigo, tin })) {
    if (!tin.trim()) return null;
    return operadorBrasileiro(paisCodigo) ? normalizarCpfCnpj(tin) : tin;
  }
  const mensagem = operadorBrasileiro(paisCodigo) ? erroCpfCnpj : 'TIN do operador inválido';
  throw new ValidationError({ tin: mensagem }, mensagem);
}

const paisCodigoSchema = z.string().trim().toUpperCase().min(1, { message: 'País é obrigatório' });
const tinOpcionalSchema = z.string().nullish();

const identificacaoAdicionalSchema = z.object({
  numero: z.string().min(1, { message: 'Número é obrigatório' }),
  agenciaEmissoraCodigo: z.string().min(1, { message: 'Agência emissora é obrigatória' })
});

export const createOperadorEstrangeiroSchema = z.object({
  catalogoId: z.number({ required_error: 'Catálogo é obrigatório' }),
  paisCodigo: paisCodigoSchema,
  tin: tinOpcionalSchema,
  nome: z.string().min(1, { message: 'Nome é obrigatório' }),
  email: z.string().email().optional().or(z.literal('')),
  codigoInterno: z.string().optional(),
  codigoPostal: z.string()
    .optional()
    .refine((val) => !val || customValidations.cep(val), { message: 'CEP inválido' }),
  logradouro: z.string().optional(),
  cidade: z.string().optional(),
  subdivisaoCodigo: z.string().optional().or(z.literal('')),
  // Situação inicial como RASCUNHO até a transmissão ao PUCOMEX
  situacao: z.enum(['RASCUNHO', 'ATIVADO', 'DESATIVADO']).default('RASCUNHO'),
  dataReferencia: z.string().datetime().optional().transform(val => val ? new Date(val) : undefined),
  identificacoesAdicionais: z.array(identificacaoAdicionalSchema).optional()
}).refine(cpfCnpjDoOperadorValido, { path: ['tin'], message: erroCpfCnpj });

export const updateOperadorEstrangeiroSchema = z.object({
  catalogoId: z.number().optional(),
  paisCodigo: paisCodigoSchema.optional(),
  tin: tinOpcionalSchema,
  nome: z.string().min(1).optional(),
  email: z.string().email().optional().or(z.literal('')),
  codigoInterno: z.string().optional(),
  codigoPostal: z.string()
    .optional()
    .refine((val) => !val || customValidations.cep(val), { message: 'CEP inválido' }),
  logradouro: z.string().optional(),
  cidade: z.string().optional(),
  subdivisaoCodigo: z.string().optional().or(z.literal('')),
  situacao: z.enum(['RASCUNHO', 'ATIVADO', 'DESATIVADO']).optional(),
  dataReferencia: z.string().datetime().optional().transform(val => val ? new Date(val) : undefined),
  identificacoesAdicionais: z.array(identificacaoAdicionalSchema).optional()
}).refine(cpfCnpjDoOperadorValido, { path: ['tin'], message: erroCpfCnpj });
