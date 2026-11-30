import { formatCPFOrCNPJ, isValidCPFOrCNPJ, normalizarCpfCnpj } from './validation';

export function isOperadorBrasileiro(paisCodigo?: string | null): boolean {
  return paisCodigo?.trim().toUpperCase() === 'BR';
}

export function formatarDocumentoOperador(paisCodigo?: string | null, tin?: string | null): string {
  if (!tin?.trim()) return '';
  if (!isOperadorBrasileiro(paisCodigo)) return tin;

  // O cadastro antigo sugeria o código do país antes do documento brasileiro.
  const documento = normalizarCpfCnpj(tin);
  if (documento.startsWith('BR') && (documento.length === 13 || documento.length === 16)) {
    const semPrefixo = documento.slice(2);
    if (isValidCPFOrCNPJ(semPrefixo).valid) return formatCPFOrCNPJ(semPrefixo);
  }
  return formatCPFOrCNPJ(tin);
}

export function documentoOperadorContem(paisCodigo: string | undefined, tin: string | null | undefined, termo: string): boolean {
  if (!tin) return false;
  if (isOperadorBrasileiro(paisCodigo)) {
    const busca = normalizarCpfCnpj(termo);
    return busca !== '' && normalizarCpfCnpj(tin).includes(busca);
  }
  return tin.toLowerCase().includes(termo.toLowerCase());
}
