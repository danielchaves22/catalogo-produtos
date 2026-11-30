import express from 'express';
import request from 'supertest';
import router from '../../routes/operador-estrangeiro.routes';
import { generateToken } from '../../utils/jwt';

jest.mock('../../config', () => ({ JWT_SECRET: 'chave-local-do-teste' }));
jest.mock('../../utils/prisma', () => ({
  catalogoPrisma: {
    operadorEstrangeiro: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn()
    }
  }
}));

const app = express();
app.use(express.json(), router);
const usuario = 'Bearer ' + generateToken({ superUserId: 7 });
const banco: Record<'create' | 'update' | 'findFirst' | 'findMany', jest.Mock> =
  jest.requireMock('../../utils/prisma').catalogoPrisma.operadorEstrangeiro;
const cadastro = { catalogoId: 3, nome: 'Fabricante', paisCodigo: 'BR' };

beforeEach(() => {
  jest.resetAllMocks();
  banco.create.mockImplementation(async ({ data }) => data);
  banco.update.mockImplementation(async ({ data }) => data);
});

it.each([
  ['BR', '12.abc.345/01de-35', '12ABC34501DE35'],
  ['br', '04.252.011/0001-10', '04252011000110'],
  ['BR', '529.982.247-25', '52998224725'],
  ['AR', 'Ar-12/xy.35', 'Ar-12/xy.35'],
  ['BR', '', null], ['AR', null, null], ['BR', undefined, undefined], ['AR', undefined, undefined]
])('cria operador de %s com identificação %s', async (paisCodigo, tin, esperado) => {
  const resposta = await request(app).post('/').set('Authorization', usuario).send({ ...cadastro, paisCodigo, tin });
  expect(resposta.status).toBe(201);
  expect(resposta.body.tin).toBe(esperado);
});

it.each(['12ABC34501DE36', '52998224724', 'A/123', '12ABC345'])('recusa documento brasileiro inválido %s', async tin => {
  const resposta = await request(app).post('/').set('Authorization', usuario).send({ ...cadastro, tin });
  expect(resposta.status).toBe(400);
  expect(resposta.body.details).toEqual([{ field: 'tin', message: 'CPF/CNPJ do operador inválido' }]);
  expect(banco.create).not.toHaveBeenCalled();
});

it.each([
  ['BR', { tin: '12.abc.345/01de-35' }, '12ABC34501DE35'],
  ['BR', { nome: 'Outro nome' }, undefined],
  ['BR', { tin: '' }, null], ['AR', { tin: null }, null],
  ['AR', { paisCodigo: 'BR' }, null], ['BR', { paisCodigo: 'US' }, null],
  ['AR', { paisCodigo: 'US' }, undefined],
  ['AR', { paisCodigo: 'BR', tin: '529.982.247-25' }, '52998224725'],
  ['BR', { paisCodigo: 'AR', tin: 'Ar-01/23' }, 'Ar-01/23']
] as const)('edita operador de %s com %j', async (paisCodigo, alteracao, esperado) => {
  banco.findFirst.mockResolvedValue({ id: 9, paisCodigo });
  const resposta = await request(app).put('/9').set('Authorization', usuario).send(alteracao);
  expect(resposta.status).toBe(200);
  expect(banco.update).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: 9, paisCodigo, catalogo: { superUserId: 7 } },
    data: expect.objectContaining({ tin: esperado })
  }));
});

it.each([['BR', { tin: 'invalido' }], ['AR', { paisCodigo: 'BR', tin: 'invalido' }]] as const)(
  'valida o documento pelo país efetivo na edição', async (paisCodigo, alteracao) => {
    banco.findFirst.mockResolvedValue({ id: 9, paisCodigo });
    const resposta = await request(app).put('/9').set('Authorization', usuario).send(alteracao);
    expect(resposta.status).toBe(400);
    expect(resposta.body.details[0].field).toBe('tin');
    expect(banco.update).not.toHaveBeenCalled();
  }
);

it('avisa quando o país muda entre a leitura e a gravação do documento', async () => {
  banco.findFirst.mockResolvedValue({ id: 9, paisCodigo: 'AR' });
  banco.update.mockRejectedValue({ code: 'P2025' });
  const resposta = await request(app).put('/9').set('Authorization', usuario).send({ tin: 'AR/001' });
  expect(resposta.status).toBe(409);
});

it.each([
  ['12.ABC.345/01DE-35', '12ABC34501DE35'], ['12ABC34501DE35', '12.ABC.345/01DE-35']
])('busca por %s com correspondência brasileira equivalente', async (termo, variante) => {
  banco.findMany.mockResolvedValue([]);
  await request(app).get('/buscar-por-tin/' + encodeURIComponent(termo)).set('Authorization', usuario).expect(200);
  expect(banco.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { catalogo: { superUserId: 7 }, OR: [{ tin: { contains: termo } }, { paisCodigo: 'BR', tin: { contains: variante } }] }
  }));
});
