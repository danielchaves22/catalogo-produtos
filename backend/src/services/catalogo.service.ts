// backend/src/services/catalogo.service.ts
import { CatalogoStatus, CatalogoAmbiente, Prisma } from '@prisma/client';
import { catalogoPrisma } from '../utils/prisma';
import { logger } from '../utils/logger';
import { normalizarAtributosProdutoPorVersao } from '../utils/produto-atributo-normalizacao';
import { formatCPFOrCNPJ, normalizarCpfCnpj } from '../utils/validation';
import { PrismaError } from '../types/prisma-error';

const documentoDuplicado = 'Já existe um catálogo com este CPF/CNPJ';

export interface CreateCatalogoDTO {
  nome: string;
  cpf_cnpj?: string;
  status: CatalogoStatus;
}

export interface UpdateCatalogoDTO {
  nome: string;
  cpf_cnpj?: string;
  status: CatalogoStatus;
}

export class CatalogoService {
  private async prepararDocumento(valor: string | undefined, superUserId: number, idAtual?: number) {
    if (valor === undefined) return undefined;
    if (valor === '') return null;
    const documento = normalizarCpfCnpj(valor);
    const existente = await catalogoPrisma.catalogo.findFirst({
      where: {
        cpf_cnpj: { in: [documento, formatCPFOrCNPJ(documento)] },
        superUserId,
        id: idAtual === undefined ? undefined : { not: idAtual }
      },
      select: { id: true }
    });
    if (existente) throw new Error(documentoDuplicado);
    return documento;
  }

  private async verificarConflitoDocumento(error: unknown, valor: string | undefined, superUserId: number, idAtual?: number) {
    const prismaError = error as PrismaError | undefined;
    if (prismaError?.code === 'P2002' && String(prismaError.meta?.target).includes('cpf_cnpj')) {
      throw new Error(documentoDuplicado);
    }
    if (prismaError?.code === 'P2034' && valor) {
      // O trigger de numeração também pode disputar locks durante cadastros simultâneos.
      // Só informe duplicidade se o documento foi efetivamente gravado por outra requisição.
      await this.prepararDocumento(valor, superUserId, idAtual);
    }
  }

  /**
   * Lista todos os catálogos
   */
  async listarTodos(superUserId: number) {
    try {
      return await catalogoPrisma.catalogo.findMany({
        where: { superUserId },
        orderBy: { ultima_alteracao: 'desc' },
        select: {
          id: true,
          nome: true,
          cpf_cnpj: true,
          ultima_alteracao: true,
          numero: true,
          status: true,
          ambiente: true,
          superUserId: true,
          certificadoId: true
        }
      });
    } catch (error: unknown) {
      logger.error('Erro ao listar catálogos:', error);
      throw new Error('Falha ao listar catálogos');
    }
  }

  /**
   * Busca um catálogo pelo ID
   */
  async buscarPorId(id: number, superUserId: number) {
    try {
      return await catalogoPrisma.catalogo.findFirst({
        where: { id, superUserId },
        select: {
          id: true,
          nome: true,
          cpf_cnpj: true,
          ultima_alteracao: true,
          numero: true,
          status: true,
          ambiente: true,
          superUserId: true,
          certificadoId: true
        }
      });
    } catch (error: unknown) {
      logger.error(`Erro ao buscar catálogo ID ${id}:`, error);
      throw new Error(`Falha ao buscar catálogo ID ${id}`);
    }
  }

  /**
   * Cria um novo catálogo
   */
  async criar(data: CreateCatalogoDTO, superUserId: number) {
    try {
      const existenteNome = await catalogoPrisma.catalogo.findFirst({
        where: { nome: data.nome, superUserId }
      });
      if (existenteNome) {
        throw new Error('Já existe um catálogo com este nome');
      }

      const documento = await this.prepararDocumento(data.cpf_cnpj, superUserId);
      return await catalogoPrisma.catalogo.create({
        data: {
          nome: data.nome,
          cpf_cnpj: documento,
          status: data.status,
          ambiente: CatalogoAmbiente.PRODUCAO,
          ultima_alteracao: new Date(),
          numero: 0,
          superUserId
        },
        select: {
          id: true,
          nome: true,
          cpf_cnpj: true,
          ultima_alteracao: true,
          numero: true,
          status: true,
          ambiente: true,
          superUserId: true,
          certificadoId: true
        }
      });
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes('Já existe')) {
        throw error;
      }
      await this.verificarConflitoDocumento(error, data.cpf_cnpj, superUserId);
      logger.error('Erro ao criar catálogo:', error);
      throw new Error('Falha ao criar catálogo');
    }
  }

  /**
   * Atualiza um catálogo existente
   */
  async atualizar(id: number, data: UpdateCatalogoDTO, superUserId: number) {
    try {
      const existenteNome = await catalogoPrisma.catalogo.findFirst({
        where: { nome: data.nome, superUserId, id: { not: id } }
      });
      if (existenteNome) {
        throw new Error('Já existe um catálogo com este nome');
      }

      const documento = await this.prepararDocumento(data.cpf_cnpj, superUserId, id);

      const atualizado = await catalogoPrisma.catalogo.updateMany({
        where: { id, superUserId },
        data: {
          nome: data.nome,
          cpf_cnpj: documento,
          status: data.status,
          ultima_alteracao: new Date()
        }
      });

      if (atualizado.count === 0) {
        throw new Error(`Catálogo ID ${id} não encontrado`);
      }

      return (await catalogoPrisma.catalogo.findFirst({
        where: { id, superUserId },
        select: {
          id: true,
          nome: true,
          cpf_cnpj: true,
          ultima_alteracao: true,
          numero: true,
          status: true,
          ambiente: true,
          superUserId: true,
          certificadoId: true
        }
      }))!;
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes('Já existe')) {
        throw error;
      }
      await this.verificarConflitoDocumento(error, data.cpf_cnpj, superUserId, id);
      logger.error(`Erro ao atualizar catálogo ID ${id}:`, error);

      throw new Error(`Falha ao atualizar catálogo ID ${id}`);
    }
  }

  /**
   * Remove um catálogo
   */




  async alterarAmbiente(id: number, _ambiente: CatalogoAmbiente, superUserId: number) {
    try {
      const atual = await catalogoPrisma.catalogo.findFirst({
        where: { id, superUserId },
        select: { ambiente: true }
      });

      if (!atual) {
        throw new Error(`Catalogo ID ${id} nao encontrado`);
      }

      if (atual.ambiente === CatalogoAmbiente.PRODUCAO) {
        return (await this.buscarPorId(id, superUserId))!;
      }

      const atualizado = await catalogoPrisma.catalogo.updateMany({
        where: { id, superUserId },
        data: {
          ambiente: CatalogoAmbiente.PRODUCAO,
          ultima_alteracao: new Date()
        }
      });

      if (atualizado.count === 0) {
        throw new Error(`Catalogo ID ${id} nao encontrado`);
      }

      return (await this.buscarPorId(id, superUserId))!;
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes('nao encontrado')) {
        throw error;
      }

      logger.error(`Erro ao alterar ambiente do catalogo ID ${id}:`, error);
      throw new Error(`Falha ao alterar ambiente do catalogo ID ${id}`);
    }
  }



async remover(id: number, superUserId: number): Promise<void> {
  try {
    await catalogoPrisma.$transaction(async (tx) => {
      const catalogo = await tx.catalogo.findFirst({
        where: { id, superUserId },
        select: { id: true }
      });

      if (!catalogo) {
        throw new Error(`Catalogo ID ${id} nao encontrado`);
      }

      const produtos = await tx.produto.findMany({
        where: { catalogoId: catalogo.id },
        select: { id: true }
      });
      const produtoIds = produtos.map((produto) => produto.id);

      if (produtoIds.length > 0) {
        await tx.produtoAtributo.deleteMany({ where: { produtoId: { in: produtoIds } } });
        await tx.codigoInternoProduto.deleteMany({ where: { produtoId: { in: produtoIds } } });
        await tx.operadorEstrangeiroProduto.deleteMany({ where: { produtoId: { in: produtoIds } } });
        await tx.produto.deleteMany({ where: { id: { in: produtoIds } } });
      }

      const operadores = await tx.operadorEstrangeiro.findMany({
        where: { catalogoId: catalogo.id },
        select: { id: true }
      });
      const operadorIds = operadores.map((operador) => operador.id);

      if (operadorIds.length > 0) {
        await tx.identificacaoAdicional.deleteMany({ where: { operadorEstrangeiroId: { in: operadorIds } } });
        await tx.operadorEstrangeiroProduto.deleteMany({ where: { operadorEstrangeiroId: { in: operadorIds } } });
        await tx.operadorEstrangeiro.deleteMany({ where: { id: { in: operadorIds } } });
      }

      await tx.catalogo.delete({ where: { id: catalogo.id } });
    });
  } catch (error: unknown) {
    logger.error(`Erro ao remover catalogo ID ${id}:`, error);
    if (error instanceof Error && error.message.includes('nao encontrado')) {
      throw error;
    }
    throw new Error(`Falha ao remover catalogo ID ${id}`);
  }
}

async clonar(id: number, nome: string, cpf_cnpj: string, superUserId: number) {
  const documento = await this.prepararDocumento(cpf_cnpj, superUserId);

  const existenteNome = await catalogoPrisma.catalogo.findFirst({
    where: { nome, superUserId }
  });
  if (existenteNome) {
    throw new Error('Ja existe um catalogo com este nome');
  }

  const original = await catalogoPrisma.catalogo.findFirst({
    where: { id, superUserId },
    include: {
      produtos: {
        include: {
          atributos: {
            include: {
              atributo: {
                select: { codigo: true }
              },
              valores: { orderBy: { ordem: 'asc' } }
            }
          },
          codigosInternos: true,
          operadoresEstrangeiros: true
        }
      },
      operadoresEstrangeiros: {
        include: { identificacoesAdicionais: true }
      }
    }
  });

  if (!original) {
    throw new Error(`Catalogo ID ${id} nao encontrado`);
  }

  return await catalogoPrisma.$transaction(async (tx) => {
    const novo = await tx.catalogo.create({
      data: {
        nome,
        cpf_cnpj: documento,
        status: original.status,
        ambiente: CatalogoAmbiente.PRODUCAO,
        ultima_alteracao: new Date(),
        numero: 0,
        superUserId
      }
    });

    const opMap = new Map<number, number>();
    for (const op of original.operadoresEstrangeiros) {
      const novoOp = await tx.operadorEstrangeiro.create({
        data: {
          catalogoId: novo.id,
          paisCodigo: op.paisCodigo,
          tin: op.tin,
          nome: op.nome,
          email: op.email,
          codigoInterno: op.codigoInterno,
          numero: 0,
          codigoPostal: op.codigoPostal,
          logradouro: op.logradouro,
          cidade: op.cidade,
          subdivisaoCodigo: op.subdivisaoCodigo,
          situacao: op.situacao,
          dataReferencia: op.dataReferencia,
          identificacoesAdicionais: op.identificacoesAdicionais.length
            ? {
                create: op.identificacoesAdicionais.map((i) => ({
                  numero: i.numero,
                  agenciaEmissoraCodigo: i.agenciaEmissoraCodigo
                }))
              }
            : undefined
        }
      });
      opMap.set(op.id, novoOp.id);
    }

    for (const prod of original.produtos) {
      const novoProduto = await tx.produto.create({
        data: {
          codigo: null,
          versao: null,
          status: prod.status ?? 'PENDENTE',
          situacao: prod.situacao,
          ncmCodigo: prod.ncmCodigo,
          modalidade: prod.modalidade,
          denominacao: prod.denominacao,
          descricao: prod.descricao,
          numero: 0,
          catalogoId: novo.id,
          versaoEstruturaAtributos: prod.versaoEstruturaAtributos,
          versaoAtributoId: prod.versaoAtributoId,
          criadoPor: prod.criadoPor,
          codigosInternos: prod.codigosInternos.length
            ? {
                create: prod.codigosInternos.map((ci) => ({ codigo: ci.codigo }))
              }
            : undefined,
          operadoresEstrangeiros: prod.operadoresEstrangeiros.length
            ? {
                create: prod.operadoresEstrangeiros.map((oe) => ({
                  paisCodigo: oe.paisCodigo,
                  conhecido: oe.conhecido,
                  operadorEstrangeiroId: oe.operadorEstrangeiroId
                    ? opMap.get(oe.operadorEstrangeiroId) || null
                    : null
                }))
              }
            : undefined
        }
      });

      const atributosNormalizados = normalizarAtributosProdutoPorVersao(prod.atributos, {
        produtoId: prod.id,
        versaoAtributoId: prod.versaoAtributoId,
        origem: 'catalogo.clonar',
      });

      for (const atributo of atributosNormalizados) {
        const novoAtributo = await tx.produtoAtributo.create({
          data: {
            produtoId: novoProduto.id,
            atributoId: atributo.atributoId,
            atributoVersaoId: atributo.atributoVersaoId,
            validadoEm: atributo.validadoEm,
            errosValidacao: atributo.errosValidacao as Prisma.InputJsonValue
          }
        });

        if (atributo.valores.length) {
          await tx.produtoAtributoValor.createMany({
            data: atributo.valores.map((valor, ordem) => ({
              produtoAtributoId: novoAtributo.id,
              valorJson: valor.valorJson as Prisma.InputJsonValue,
              ordem: valor.ordem ?? ordem
            }))
          });
        }
      }
    }

    return novo;
  }).catch(async (error: unknown) => {
    await this.verificarConflitoDocumento(error, cpf_cnpj, superUserId);
    throw error;
  });
}

  async vincularCertificado(id: number, certificadoId: number, superUserId: number): Promise<void> {
    await catalogoPrisma.catalogo.updateMany({
      where: { id, superUserId },
      data: { certificadoId }
    });
  }

  async obterCertificadoPath(id: number, superUserId: number): Promise<string | null> {
    const catalogo = await catalogoPrisma.catalogo.findFirst({
      where: { id, superUserId },
      select: { certificado: { select: { pfxPath: true } } }
    });
    return catalogo?.certificado?.pfxPath || null;
  }
}
