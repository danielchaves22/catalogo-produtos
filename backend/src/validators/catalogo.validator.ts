// backend/src/validators/catalogo.validator.ts
import { z } from 'zod';
import { isValidCPFOrCNPJ } from '../utils/validation';

const cpfCnpj = z.string().refine(valor => isValidCPFOrCNPJ(valor).valid, {
  message: 'CPF ou CNPJ inválido'
});
const cpfCnpjOpcional = cpfCnpj.or(z.literal('')).optional();

export const createCatalogoSchema = z.object({
  nome: z.string().min(1, { message: 'Nome é obrigatório' }),
  cpf_cnpj: cpfCnpjOpcional,
  status: z.enum(['ATIVO', 'INATIVO'], {
    message: 'Status deve ser ATIVO ou INATIVO'
  })
});

export const updateCatalogoSchema = z.object({
  nome: z.string().min(1, { message: 'Nome é obrigatório' }),
  cpf_cnpj: cpfCnpjOpcional,
  status: z.enum(['ATIVO', 'INATIVO'], {
    message: 'Status deve ser ATIVO ou INATIVO'
  })
});

export const cloneCatalogoSchema = z.object({
  nome: z.string().min(1, { message: 'Nome é obrigatório' }),
  cpf_cnpj: cpfCnpj
});

export const updateCatalogoAmbienteSchema = z.object({
  ambiente: z.enum(['HOMOLOGACAO', 'PRODUCAO'], {
    message: 'Ambiente deve ser HOMOLOGACAO ou PRODUCAO'
  })
});

