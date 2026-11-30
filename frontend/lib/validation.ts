// frontend/lib/validation.ts (CORRIGIDO)
/**
 * Utilitários de validação para frontend (espelha o backend)
 */

/**
 * Remove caracteres não numéricos
 */
export function onlyNumbers(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/\D/g, '');
}

const formatoCPF = /^\d{11}$/;
const formatoCNPJ = /^[A-Z0-9]{12}\d{2}$/;

export function normalizarCpfCnpj(value: string | null | undefined): string {
  return (value || '').trim().replace(/[./-]/g, '').replace(/[a-z]/g, letra => letra.toUpperCase());
}

/**
 * Valida CPF
 */
export function isValidCPF(cpf: string | null | undefined): boolean {
  if (!cpf) return false;
  
  const cleanCPF = normalizarCpfCnpj(cpf);
  
  if (!formatoCPF.test(cleanCPF)) return false;
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false;
  
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
  }
  let remainder = 11 - (sum % 11);
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.charAt(9))) return false;
  
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (11 - i);
  }
  remainder = 11 - (sum % 11);
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.charAt(10))) return false;
  
  return true;
}

function calcularDigitoCNPJ(base: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    // Regra da Receita Federal: '0' vale 0, 'A' vale 17.
    soma += (base.charCodeAt(i) - 48) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function isValidCNPJ(cnpj: string | null | undefined): boolean {
  const documento = normalizarCpfCnpj(cnpj);
  if (!formatoCNPJ.test(documento) || /^(\d)\1{13}$/.test(documento)) return false;
  return calcularDigitoCNPJ(documento.slice(0, 12)) === Number(documento[12]) &&
    calcularDigitoCNPJ(documento.slice(0, 13)) === Number(documento[13]);
}

/**
 * Valida CEP
 */
export function isValidCEP(cep: string | null | undefined): boolean {
  if (!cep) return false;
  
  const cleanCEP = onlyNumbers(cep);
  return cleanCEP.length === 8 && cleanCEP !== '00000000';
}

/**
 * Valida CPF ou CNPJ automaticamente
 */
export function isValidCPFOrCNPJ(value: string | null | undefined): { valid: boolean; type: 'CPF' | 'CNPJ' | null; message?: string } {
  if (!value) {
    return { 
      valid: false, 
      type: null, 
      message: 'Campo obrigatório' 
    };
  }
  
  const cleanValue = normalizarCpfCnpj(value);
  
  if (formatoCPF.test(cleanValue)) {
    const valid = isValidCPF(cleanValue);
    return { 
      valid, 
      type: 'CPF',
      message: valid ? undefined : 'CPF inválido'
    };
  } else if (formatoCNPJ.test(cleanValue)) {
    const valid = isValidCNPJ(cleanValue);
    return { 
      valid, 
      type: 'CNPJ',
      message: valid ? undefined : 'CNPJ inválido'
    };
  }
  
  return { 
    valid: false, 
    type: null, 
    message: 'Informe um CPF de 11 dígitos ou um CNPJ de 14 caracteres.'
  };
}

/**
 * Formata CPF
 */
export function formatCPF(cpf: string | null | undefined): string {
  if (!cpf) return '';
  
  const cleanCPF = normalizarCpfCnpj(cpf);
  if (!formatoCPF.test(cleanCPF)) return cpf;
  
  return cleanCPF.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/**
 * Formata CNPJ
 */
export function formatCNPJ(cnpj: string | null | undefined): string {
  if (!cnpj) return '';
  
  const cleanCNPJ = normalizarCpfCnpj(cnpj);
  if (!formatoCNPJ.test(cleanCNPJ)) return cnpj;
  
  return formatarCnpjParcial(cleanCNPJ);
}

export function formatarCnpjParcial(value: string): string {
  const raiz = [value.slice(0, 2), value.slice(2, 5), value.slice(5, 8)].filter(Boolean).join('.');
  const ordem = value.slice(8, 12);
  const verificadores = value.slice(12);
  return raiz + (ordem ? '/' + ordem : '') + (verificadores ? '-' + verificadores : '');
}

/**
 * Formata CEP
 */
export function formatCEP(cep: string | null | undefined): string {
  if (!cep) return '';
  
  const cleanCEP = onlyNumbers(cep);
  if (cleanCEP.length !== 8) return cep;
  
  return cleanCEP.replace(/(\d{5})(\d{3})/, '$1-$2');
}

/**
 * Formata CPF ou CNPJ automaticamente
 */
export function formatCPFOrCNPJ(value: string | null | undefined): string {
  if (!value) return '';
  
  const cleanValue = normalizarCpfCnpj(value);
  
  if (formatoCPF.test(cleanValue)) {
    return formatCPF(cleanValue);
  } else if (cleanValue.length === 14) {
    return formatCNPJ(value);
  }
  
  return value;
}

/**
 * Mensagens de erro padrão
 */
export const validationMessages = {
  cpf: {
    invalid: 'CPF inválido',
    required: 'CPF é obrigatório',
    format: 'CPF deve ter 11 dígitos'
  },
  cnpj: {
    invalid: 'CNPJ inválido',
    required: 'CNPJ é obrigatório',
    format: 'CNPJ deve ter 14 caracteres, com dois dígitos verificadores no final'
  },
  cep: {
    invalid: 'CEP inválido',
    required: 'CEP é obrigatório',
    format: 'CEP deve ter 8 dígitos'
  },
  cpfCnpj: {
    invalid: 'CPF ou CNPJ inválido',
    required: 'CPF ou CNPJ é obrigatório',
    format: 'Informe um CPF de 11 dígitos ou um CNPJ de 14 caracteres.'
  }
};
