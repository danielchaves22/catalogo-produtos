import assert from 'node:assert/strict';
import { documentoOperadorContem, formatarDocumentoOperador } from '../operador-documento';

for (const [documento, exibido] of [
  ['52998224725', '529.982.247-25'],
  ['04252011000110', '04.252.011/0001-10'],
  ['12abc34501de35', '12.ABC.345/01DE-35'],
  ['BRABC34501DE02', 'BR.ABC.345/01DE-02'],
]) {
  assert.equal(formatarDocumentoOperador('BR', documento), exibido);
  assert.equal(formatarDocumentoOperador('BR', 'BR' + documento), exibido);
  assert.ok(documentoOperadorContem('BR', 'BR' + documento, exibido));
  assert.ok(documentoOperadorContem('BR', documento, exibido));
  assert.ok(documentoOperadorContem('BR', exibido, documento));
  assert.equal(formatarDocumentoOperador('AR', documento), documento);
}

assert.equal(formatarDocumentoOperador('BR', null), '');
assert.equal(formatarDocumentoOperador('BR', 'BR52998224724'), 'BR52998224724');
assert.equal(formatarDocumentoOperador('AR', 'BR52998224725'), 'BR52998224725');
assert.equal(formatarDocumentoOperador('AR', ''), '');
assert.equal(formatarDocumentoOperador('AR', 'AR-01/xy'), 'AR-01/xy');
assert.ok(documentoOperadorContem('AR', 'AR-01/xy', '01/XY'));
assert.equal(documentoOperadorContem('AR', 'AR-01/xy', 'ar01'), false);
assert.equal(documentoOperadorContem('BR', null, '04252011'), false);
assert.equal(documentoOperadorContem('BR', '12ABC34501DE35', '/'), false);
