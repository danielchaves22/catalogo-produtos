// backend/src/utils/validation.ts
/**
 * Utilitários de validação para CPF, CNPJ, CEP
 */

/**
 * Remove caracteres não numéricos
 */
export function onlyNumbers(value: string): string {
  return value.replace(/\D/g, '');
}

const formatoCPF = /^\d{11}$/;
const formatoCNPJ = /^[A-Z0-9]{12}\d{2}$/;

export function normalizarCpfCnpj(valor: string): string {
  return valor.trim().replace(/[./-]/g, '').replace(/[a-z]/g, letra => letra.toUpperCase());
}

// O CATP identifica pessoa física pelo CPF completo e pessoa jurídica pela raiz.
export function extrairCpfCnpjRaiz(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const documento = normalizarCpfCnpj(valor);
  if (formatoCPF.test(documento)) return documento;
  return formatoCNPJ.test(documento) ? documento.slice(0, 8) : null;
}

/**
 * Valida CPF
 */
export function isValidCPF(cpf: string): boolean {
  const cleanCPF = normalizarCpfCnpj(cpf);
  
  // CPF deve ter 11 dígitos
  if (!formatoCPF.test(cleanCPF)) return false;
  
  // Verifica se todos os dígitos são iguais
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false;
  
  // Valida primeiro dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i)) * (10 - i);
  }
  let remainder = 11 - (sum % 11);
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cleanCPF.charAt(9))) return false;
  
  // Valida segundo dígito verificador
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

export function isValidCNPJ(cnpj: string): boolean {
  const documento = normalizarCpfCnpj(cnpj);
  if (!formatoCNPJ.test(documento) || /^(\d)\1{13}$/.test(documento)) return false;
  return calcularDigitoCNPJ(documento.slice(0, 12)) === Number(documento[12]) &&
    calcularDigitoCNPJ(documento.slice(0, 13)) === Number(documento[13]);
}

/**
 * Valida CEP
 */
export function isValidCEP(cep: string): boolean {
  const cleanCEP = onlyNumbers(cep);
  
  // CEP deve ter 8 dígitos
  if (cleanCEP.length !== 8) return false;
  
  // Verifica se não são todos zeros
  if (cleanCEP === '00000000') return false;
  
  return true;
}

/**
 * Valida CPF ou CNPJ automaticamente
 */
export function isValidCPFOrCNPJ(value: string): { valid: boolean; type: 'CPF' | 'CNPJ' | null } {
  const cleanValue = normalizarCpfCnpj(value);
  
  if (formatoCPF.test(cleanValue)) {
    return { valid: isValidCPF(cleanValue), type: 'CPF' };
  } else if (formatoCNPJ.test(cleanValue)) {
    return { valid: isValidCNPJ(cleanValue), type: 'CNPJ' };
  }
  
  return { valid: false, type: null };
}

/**
 * Formata CPF
 */
export function formatCPF(cpf: string): string {
  const cleanCPF = normalizarCpfCnpj(cpf);
  if (!formatoCPF.test(cleanCPF)) return cpf;
  
  return cleanCPF.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/**
 * Formata CNPJ
 */
export function formatCNPJ(cnpj: string): string {
  const cleanCNPJ = normalizarCpfCnpj(cnpj);
  if (!formatoCNPJ.test(cleanCNPJ)) return cnpj;
  
  return cleanCNPJ.replace(/(.{2})(.{3})(.{3})(.{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

/**
 * Formata CEP
 */
export function formatCEP(cep: string): string {
  const cleanCEP = onlyNumbers(cep);
  if (cleanCEP.length !== 8) return cep;
  
  return cleanCEP.replace(/(\d{5})(\d{3})/, '$1-$2');
}

/**
 * Formata CPF ou CNPJ automaticamente
 */
export function formatCPFOrCNPJ(value: string): string {
  const cleanValue = normalizarCpfCnpj(value);
  
  if (formatoCPF.test(cleanValue)) {
    return formatCPF(cleanValue);
  } else if (formatoCNPJ.test(cleanValue)) {
    return formatCNPJ(cleanValue);
  }
  
  return value;
}

/**
 * Tipos de validação personalizados para Zod
 */
export const customValidations = {
  cpf: (value: string) => {
    if (!value) return true; // Campo opcional
    return isValidCPF(value);
  },
  cnpj: (value: string) => {
    if (!value) return true; // Campo opcional
    return isValidCNPJ(value);
  },
  cpfOrCnpj: (value: string) => {
    if (!value) return true; // Campo opcional
    return isValidCPFOrCNPJ(value).valid;
  },
  cep: (value: string) => {
    if (!value) return true; // Campo opcional
    return isValidCEP(value);
  }
};
