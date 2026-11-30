import assert from 'node:assert/strict';
import { catalogoCorrespondeAoFiltro, ncmCorrespondeAoFiltro } from '../filtro-catalogo';
import { formatarCnpjParcial, formatCPFOrCNPJ, isValidCPFOrCNPJ, normalizarCpfCnpj } from '../validation';

const documentos = [
  ['12ABC34501DE35', '12.ABC.345/01DE-35', 'CNPJ'],
  ['L590C773892L88', 'L5.90C.773/892L-88', 'CNPJ'],
  ['042520110A0104', '04.252.011/0A01-04', 'CNPJ'],
  ['04252011000110', '04.252.011/0001-10', 'CNPJ'],
  ['52998224725', '529.982.247-25', 'CPF'],
];

for (const [documento, formatado, tipo] of documentos) {
  for (const entrada of [documento, formatado, formatado.toLowerCase()]) {
    assert.equal(normalizarCpfCnpj(entrada), documento);
    assert.equal(formatCPFOrCNPJ(entrada), formatado);
    assert.deepEqual(isValidCPFOrCNPJ(entrada), { valid: true, type: tipo, message: undefined });
  }
}

for (const invalido of [
  '12ABC34501DE36', '12ABC34501DE3A', '12@BC34501DE35', 'ABC52998224725',
  '00000000000000', '11111111111', '529.982.247-24', '04.252.011/0001-11',
]) {
  assert.equal(isValidCPFOrCNPJ(invalido).valid, false, invalido);
}

assert.equal(formatarCnpjParcial('12A'), '12.A');
assert.equal(formatarCnpjParcial('12ABC3'), '12.ABC.3');
assert.equal(formatarCnpjParcial('12ABC3450'), '12.ABC.345/0');
assert.equal(formatarCnpjParcial('12ABC34501DE3'), '12.ABC.345/01DE-3');

const catalogo = { nome: 'Importadora', numero: 67, cpf_cnpj: '12.ABC.345/01DE-35' };
for (const termo of ['abc', '12.abc', '01de', '12abc34501de35', 'importa', '67']) {
  assert.equal(catalogoCorrespondeAoFiltro(catalogo, termo), true, termo);
}
for (const termo of ['12345', 'abx', '.']) {
  assert.equal(catalogoCorrespondeAoFiltro(catalogo, termo), false, termo);
}
assert.equal(ncmCorrespondeAoFiltro('1234.56.78', '34.56'), true);
for (const termo of ['abc', '12abc', '.']) {
  assert.equal(ncmCorrespondeAoFiltro('12345678', termo), false, termo);
}

console.log('Testes de CPF/CNPJ, máscaras e filtros de catálogo passaram.');
