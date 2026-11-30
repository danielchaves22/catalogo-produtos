import { normalizarCpfCnpj } from './validation';

interface CatalogoFiltravel {
  nome: string | null;
  numero: number | null;
  cpf_cnpj: string | null;
}

export function catalogoCorrespondeAoFiltro(catalogo: CatalogoFiltravel | null | undefined, termo: string): boolean {
  if (!catalogo) return false;
  const documentoBuscado = normalizarCpfCnpj(termo);
  return Boolean(catalogo.nome?.toLowerCase().includes(termo))
    || String(catalogo.numero ?? '').includes(termo)
    || (documentoBuscado !== '' && normalizarCpfCnpj(catalogo.cpf_cnpj).includes(documentoBuscado));
}

export function ncmCorrespondeAoFiltro(ncm: string, termo: string): boolean {
  const codigoBuscado = termo.replace(/\./g, '');
  return /^\d+$/.test(codigoBuscado) && ncm.replace(/\./g, '').includes(codigoBuscado);
}
