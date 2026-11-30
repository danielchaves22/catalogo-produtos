import { ProdutoExportacaoService } from '../produto-exportacao.service';
import {
  criarBundleSiscomexArquivo,
  ProdutoImportacaoSiscomexArquivoService,
  ProdutoSiscomexArquivoBundle,
} from '../produto-importacao-siscomex-arquivo.service';
import { ProdutoService } from '../produto.service';

jest.mock('../../utils/prisma', () => ({
  catalogoPrisma: {
    pais: { findMany: jest.fn() },
    subdivisao: { findMany: jest.fn() },
    produto: { findMany: jest.fn() },
    ncmCache: { findUnique: jest.fn() },
    importacaoProdutoItem: { create: jest.fn() },
    operadorEstrangeiro: { findMany: jest.fn(), create: jest.fn() },
    operadorEstrangeiroProduto: { findMany: jest.fn(), create: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const { catalogoPrisma: banco } = jest.requireMock('../../utils/prisma');

const produto = {
  id: 10, codigo: '1', versao: '1', versaoAtributoId: null,
  status: 'TRANSMITIDO', situacao: 'ATIVADO', modalidade: 'IMPORTACAO',
  ncmCodigo: '01010101', denominacao: 'Produto teste', descricao: 'Produto teste',
  atributos: [], codigosInternos: [],
};
const operador = { codigo: 'OE_1', codigoPais: 'AR', nome: 'Operador teste' };
const vinculo = { id: 11, paisCodigo: 'AR', conhecido: true, operadorEstrangeiro: operador };

function arquivoJson(nome: string, registros: unknown[]) {
  return { nome, conteudoBase64: Buffer.from(JSON.stringify(registros)).toString('base64') };
}

describe('CPF e raiz do CNPJ nos arquivos do SISCOMEX', () => {
  const exportacao = new ProdutoExportacaoService();
  const produtoService = Object.assign(new ProdutoService(), { criar: jest.fn() });
  const importacao = new ProdutoImportacaoSiscomexArquivoService(produtoService);

  function importar(documento: string | null, arquivos: ProdutoSiscomexArquivoBundle['arquivos']) {
    return importacao.processar({
      importacaoId: 8, superUserId: 1,
      catalogo: { id: 5, nome: 'Catálogo destino', numero: 1, cpf_cnpj: documento },
      bundle: criarBundleSiscomexArquivo(arquivos),
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    banco.pais.findMany.mockResolvedValue([{ codigo: 'AR' }]);
    banco.subdivisao.findMany.mockResolvedValue([]);
    banco.produto.findMany.mockResolvedValue([]);
    banco.operadorEstrangeiro.findMany.mockResolvedValue([]);
    banco.operadorEstrangeiroProduto.findMany.mockResolvedValue([]);
    banco.ncmCache.findUnique.mockResolvedValue({ codigo: produto.ncmCodigo });
    banco.$transaction.mockImplementation((callback: (tx: typeof banco) => Promise<unknown>) => callback(banco));
    produtoService.criar.mockResolvedValue(produto);
    banco.operadorEstrangeiro.create.mockResolvedValue({ ...operador, id: 24, paisCodigo: 'AR' });
    banco.operadorEstrangeiroProduto.create.mockResolvedValue({ id: 29 });
  });

  it.each([
    ['12.ABC.345/01DE-35', '12ABC345'],
    ['04.252.011/0001-10', '04252011'],
    ['529.982.247-25', '52998224725'],
    [null, null],
  ])('exporta e reimporta produtos e vínculos do catálogo %s', async (documento, raiz) => {
    const catalogo = { id: 5, cpf_cnpj: documento, certificadoId: null };
    const produtos = exportacao.transformarParaSiscomex([{ ...produto, catalogo }]);
    const fabricantes = exportacao.transformarFabricantesParaSiscomex([
      { ...vinculo, produto: { codigo: produto.codigo, catalogo } },
    ]);
    expect(produtos[0].cpfCnpjRaiz).toBe(raiz);
    expect(fabricantes[0].cpfCnpjRaiz).toBe(raiz);

    const resultado = await importar(documento, {
      produtos: arquivoJson('produtos.json', produtos),
      operadores: arquivoJson('operadores.json', [{ ...operador, cpfCnpjRaiz: raiz?.toLowerCase() }]),
      fabricantes: arquivoJson('fabricantes.json', fabricantes),
    });
    expect(resultado.resultadoFinal).toBe('SUCESSO');
    expect(resultado.resumo.produtos.criados).toBe(1);
    expect(resultado.resumo.operadores.criados).toBe(1);
    expect(resultado.resumo.vinculos.criadosComOperador).toBe(1);
  });

  it.each(['produtos', 'operadores', 'fabricantes'])(
    'recusa titular divergente em %s antes de processar o lote',
    async tipo => {
      const arquivos = {
        produtos: arquivoJson('produtos.json', [{ cpfCnpjRaiz: '12ABCDEF' }]),
        [tipo]: arquivoJson(tipo + '.json', [{ cpfCnpjRaiz: '12345678' }]),
      };
      await expect(importar('12.ABC.DEF/0A01-12', arquivos)).rejects.toThrow(/nao corresponde/);
      expect(banco.produto.findMany).not.toHaveBeenCalled();
    }
  );

  it('importa a identificação opcional pelo país e aponta o documento inválido por operador', async () => {
    const operadores = [
      { codigoPais: 'BR', tin: '12.abc.345/01de-35' },
      { codigoPais: 'BR', tin: '529.982.247-25' },
      { codigoPais: 'BR', tin: '04.252.011/0001-10' },
      { codigoPais: 'BR', tin: '12.ABC.345/01DE-36' },
      { codigoPais: 'BR' },
      { codigoPais: 'AR', tin: 'Ar/23.45-X' },
      { codigoPais: 'AR' },
    ].map((item, i) => ({ ...item, seq: i + 1, codigo: 'OE_' + (i + 1), nome: 'Operador ' + (i + 1) }));
    banco.pais.findMany.mockResolvedValue([{ codigo: 'BR' }, { codigo: 'AR' }]);
    const catalogo = { id: 5, cpf_cnpj: '04.252.011/0001-10', certificadoId: null };
    const produtos = exportacao.transformarParaSiscomex([{ ...produto, catalogo }]);
    const resultado = await importar(catalogo.cpf_cnpj, {
      produtos: arquivoJson('produtos.json', produtos),
      operadores: arquivoJson('operadores.json', operadores.map(item => ({ ...item, cpfCnpjRaiz: '04252011' }))),
    });

    expect(resultado.resultadoFinal).toBe('ATENCAO');
    expect(resultado.resumo.operadores).toMatchObject({
      criados: 6, comErro: 1,
      pendencias: [{ referencia: 'OE-4', motivo: expect.stringContaining('CPF/CNPJ') }],
    });
    const criarOperador = banco.operadorEstrangeiro.create as jest.Mock;
    expect(criarOperador.mock.calls.map(([{ data }]) => [data.codigo, data.tin])).toEqual([
      ['OE_1', '12ABC34501DE35'], ['OE_2', '52998224725'], ['OE_3', '04252011000110'],
      ['OE_5', undefined], ['OE_6', 'Ar/23.45-X'], ['OE_7', undefined],
    ]);
  });

  it('rejeita documento malformado no catálogo e raiz malformada no arquivo', async () => {
    const produtos = arquivoJson('produtos.json', [{ cpfCnpjRaiz: '12ABC345' }]);
    await expect(importar('12ABC', { produtos })).rejects.toThrow(/catálogo selecionado é inválido/);
    const raizInvalida = arquivoJson('produtos.json', [{ cpfCnpjRaiz: '12ABC-345' }]);
    await expect(importar(null, { produtos: raizInvalida })).rejects.toThrow(/inválido no arquivo/);
    expect(banco.produto.findMany).not.toHaveBeenCalled();
  });

  it('rejeita uma exportação cujo catálogo tem documento malformado', () => {
    const catalogo = { id: 5, cpf_cnpj: '12ABC', certificadoId: null };
    expect(() => exportacao.transformarParaSiscomex([{ ...produto, catalogo }])).toThrow(/inválido para exportação/);
    expect(() => exportacao.transformarFabricantesParaSiscomex([
      { ...vinculo, produto: { codigo: produto.codigo, catalogo } },
    ])).toThrow(/inválido para exportação/);
  });
});
