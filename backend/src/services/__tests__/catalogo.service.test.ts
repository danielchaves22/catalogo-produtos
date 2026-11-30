import { CatalogoService } from '../catalogo.service'
import { catalogoPrisma } from '../../utils/prisma'
import { CatalogoStatus } from '@prisma/client'

jest.mock('../../utils/prisma', () => ({
  catalogoPrisma: {
    catalogo: {
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn()
    },
    $transaction: jest.fn(),
  }
}))

describe('CatalogoService', () => {
  const service = new CatalogoService()

  afterEach(() => {
    jest.clearAllMocks()
  })

  it.each([
    ['12.abc.345/01de-35', '12ABC34501DE35', '12.ABC.345/01DE-35'],
    ['04.252.011/0001-10', '04252011000110', '04.252.011/0001-10'],
    ['529.982.247-25', '52998224725', '529.982.247-25'],
  ])('usa a mesma identidade ao criar, editar e clonar com %s', async (entrada, canonico, mascara) => {
    const dados = { nome: 'Catálogo', cpf_cnpj: entrada, status: CatalogoStatus.ATIVO }
    const filtroDocumento = { cpf_cnpj: { in: [canonico, mascara] }, superUserId: 50 }
    const findFirst = catalogoPrisma.catalogo.findFirst as jest.Mock
    await service.criar(dados, 50)
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: filtroDocumento }))
    expect(catalogoPrisma.catalogo.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ cpf_cnpj: canonico }),
    }))

    ;(catalogoPrisma.catalogo.updateMany as jest.Mock).mockResolvedValueOnce({ count: 1 })
    await service.atualizar(7, dados, 50)
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { ...filtroDocumento, id: { not: 7 } },
    }))
    expect(catalogoPrisma.catalogo.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ cpf_cnpj: canonico }),
    }))

    findFirst.mockClear()
    findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: 'ATIVO', produtos: [], operadoresEstrangeiros: [] })
    const tx = { catalogo: { create: jest.fn().mockResolvedValue({ id: 8 }) } }
    ;(catalogoPrisma.$transaction as jest.Mock).mockImplementationOnce(callback => callback(tx))
    await service.clonar(7, 'Clone', entrada, 50)
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: filtroDocumento }))
    expect(tx.catalogo.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ cpf_cnpj: canonico }),
    })
  })

  it('recusa clonagem se o mesmo titular já está cadastrado com máscara', async () => {
    const findFirst = catalogoPrisma.catalogo.findFirst as jest.Mock
    findFirst.mockImplementationOnce(({ where }) =>
      where.superUserId === 50 && where.cpf_cnpj.in.includes('12.ABC.345/01DE-35') ? { id: 2 } : null
    )
    await expect(service.clonar(1, 'Clone', '12ABC34501DE35', 50)).rejects.toThrow('CPF/CNPJ')
    expect(catalogoPrisma.$transaction).not.toHaveBeenCalled()
  })

  it('reconhece duplicidade quando outro cadastro grava o documento durante a criação', async () => {
    ;(catalogoPrisma.catalogo.create as jest.Mock).mockRejectedValueOnce({
      code: 'P2002', meta: { target: 'uk_superuser_cpf_cnpj' },
    })
    await expect(service.criar({
      nome: 'Novo', cpf_cnpj: '12.abc.345/01de-35', status: CatalogoStatus.ATIVO,
    }, 50)).rejects.toThrow('Já existe um catálogo com este CPF/CNPJ')
  })

  it('só reporta conflito de escrita como duplicidade se o CPF/CNPJ foi gravado', async () => {
    const dados = { nome: 'Novo', cpf_cnpj: '12ABC34501DE35', status: CatalogoStatus.ATIVO }
    const create = catalogoPrisma.catalogo.create as jest.Mock
    const findFirst = catalogoPrisma.catalogo.findFirst as jest.Mock
    findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 2 })
    create.mockRejectedValueOnce({ code: 'P2034' })
    await expect(service.criar(dados, 50)).rejects.toThrow('Já existe um catálogo com este CPF/CNPJ')
    create.mockRejectedValueOnce({ code: 'P2034' })
    await expect(service.criar(dados, 50)).rejects.toThrow('Falha ao criar catálogo')
  })

  it('grava nulo quando o documento é limpo e preserva o campo omitido na edição', async () => {
    const dados = { nome: 'Sem documento', status: CatalogoStatus.ATIVO }
    await service.criar({ ...dados, cpf_cnpj: '' }, 50)
    expect(catalogoPrisma.catalogo.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ cpf_cnpj: null }),
    }))
    const updateMany = catalogoPrisma.catalogo.updateMany as jest.Mock
    updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 1 })
    await service.atualizar(7, dados, 50)
    await service.atualizar(7, { ...dados, cpf_cnpj: '' }, 50)
    expect(updateMany.mock.calls.map(([{ data }]) => data.cpf_cnpj)).toEqual([undefined, null])
  })

  it('nao permite criar catalogo com CPF/CNPJ ja existente', async () => {
    ;(catalogoPrisma.catalogo.findFirst as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 1 })

    await expect(
      service.criar({ nome: 'Teste', cpf_cnpj: '12345678901', status: CatalogoStatus.ATIVO }, 1)
    ).rejects.toThrow('CPF/CNPJ')
  })

  it('nao permite atualizar catalogo com CPF/CNPJ ja existente', async () => {
    ;(catalogoPrisma.catalogo.findFirst as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 2 })

    await expect(
      service.atualizar(1, { nome: 'Teste', cpf_cnpj: '12345678901', status: CatalogoStatus.ATIVO }, 1)
    ).rejects.toThrow('CPF/CNPJ')
    expect(catalogoPrisma.catalogo.updateMany).not.toHaveBeenCalled()
  })

  it('clona somente os atributos da versao ativa quando ha duplicidade por codigo', async () => {
    ;(catalogoPrisma.catalogo.findFirst as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 1,
        status: CatalogoStatus.ATIVO,
        operadoresEstrangeiros: [],
        produtos: [
          {
            id: 20,
            versao: 1,
            status: 'APROVADO',
            situacao: 'RASCUNHO',
            ncmCodigo: '12345678',
            modalidade: 'IMPORTACAO',
            denominacao: 'Produto legado',
            descricao: 'Descricao',
            versaoEstruturaAtributos: 4,
            versaoAtributoId: 704,
            criadoPor: null,
            codigosInternos: [],
            operadoresEstrangeiros: [],
            atributos: [
              {
                id: 100,
                atributoId: 7834,
                atributoVersaoId: 586,
                validadoEm: null,
                errosValidacao: null,
                atributo: { codigo: 'ATT_14545' },
                valores: [{ valorJson: 'ANTIGO', ordem: 0 }],
              },
              {
                id: 101,
                atributoId: 9306,
                atributoVersaoId: 704,
                validadoEm: null,
                errosValidacao: null,
                atributo: { codigo: 'ATT_14545' },
                valores: [{ valorJson: 'ATUAL', ordem: 0 }],
              },
            ],
          }
        ],
      })

    const tx = {
      catalogo: { create: jest.fn().mockResolvedValue({ id: 99 }) },
      operadorEstrangeiro: { create: jest.fn() },
      produto: { create: jest.fn().mockResolvedValue({ id: 200 }) },
      produtoAtributo: { create: jest.fn().mockResolvedValue({ id: 300 }) },
      produtoAtributoValor: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
    }

    ;(catalogoPrisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => callback(tx))

    await service.clonar(1, 'Catalogo clone', '12345678000199', 50)

    expect(tx.produtoAtributo.create).toHaveBeenCalledTimes(1)
    expect(tx.produtoAtributo.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        produtoId: 200,
        atributoId: 9306,
        atributoVersaoId: 704,
      })
    })
    expect(tx.produtoAtributoValor.createMany).toHaveBeenCalledWith({
      data: [
        {
          produtoAtributoId: 300,
          valorJson: 'ATUAL',
          ordem: 0,
        },
      ]
    })
  })
})
