import { createCatalogoSchema, updateCatalogoSchema, cloneCatalogoSchema } from '../catalogo.validator';
import { extrairCpfCnpjRaiz, formatCPFOrCNPJ, isValidCPFOrCNPJ } from '../../utils/validation';

const dados = { nome: 'Catálogo', status: 'ATIVO' };
const validos = [
  { entrada: '12.abc.345/01de-35', tipo: 'CNPJ', formatado: '12.ABC.345/01DE-35', raiz: '12ABC345' },
  { entrada: '04252011000110', tipo: 'CNPJ', formatado: '04.252.011/0001-10', raiz: '04252011' },
  { entrada: '04.252.011/00AB-46', tipo: 'CNPJ', formatado: '04.252.011/00AB-46', raiz: '04252011' },
  { entrada: 'L590C773892L88', tipo: 'CNPJ', formatado: 'L5.90C.773/892L-88', raiz: 'L590C773' },
  { entrada: '52998224725', tipo: 'CPF', formatado: '529.982.247-25', raiz: '52998224725' },
];

describe.each([
  ['criar', createCatalogoSchema],
  ['editar', updateCatalogoSchema],
  ['clonar', cloneCatalogoSchema],
] as const)('Documentos do catálogo ao %s', (_acao, schema) => {
  it.each(validos)('aceita $entrada', ({ entrada }) => {
    expect(schema.safeParse({ ...dados, cpf_cnpj: entrada }).success).toBe(true);
  });

  it.each([
    '12ABC34501DE34', '12ABC34501DE3A', '12ABC34501D@35', '12ABC34501DÉ35',
    'ABC52998224725', '00000000000000', '52998224724', '00000000000', '12ABC345'
  ])('recusa %s', entrada => {
    expect(schema.safeParse({ ...dados, cpf_cnpj: entrada }).success).toBe(false);
  });
});

it.each(validos)('classifica, formata e extrai o titular de $entrada', ({ entrada, tipo, formatado, raiz }) => {
  expect(isValidCPFOrCNPJ(entrada)).toEqual({ valid: true, type: tipo });
  expect(formatCPFOrCNPJ(entrada)).toBe(formatado);
  expect(extrairCpfCnpjRaiz(entrada)).toBe(raiz);
});

it('preserva as regras de preenchimento das operações', () => {
  for (const cpf_cnpj of ['', undefined]) {
    expect(createCatalogoSchema.safeParse({ ...dados, cpf_cnpj }).success).toBe(true);
    expect(updateCatalogoSchema.safeParse({ ...dados, cpf_cnpj }).success).toBe(true);
    expect(cloneCatalogoSchema.safeParse({ ...dados, cpf_cnpj }).success).toBe(false);
  }
});

it('somente extrai a raiz de um documento de estrutura completa', () => {
  for (const documento of [null, undefined, '', '12ABC345', '123456789', '12ABC34501DE3X']) {
    expect(extrairCpfCnpjRaiz(documento)).toBeNull();
  }
});
