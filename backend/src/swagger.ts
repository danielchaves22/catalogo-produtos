// src/swagger.ts (atualizado com definições de catálogos)
import { Express } from 'express';
import swaggerJsdoc, { Options } from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { API_PREFIX } from './config';

const documentoCatalogo = {
  type: 'string',
  description: 'CPF de 11 dígitos ou CNPJ de 12 caracteres alfanuméricos e 2 dígitos verificadores. Aceita entrada com ou sem máscara.',
  example: '12ABC34501DE35'
};

const swaggerOptions: Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Catalogo de Produtos Backend API',
      version: '1.0.0',
      description: 'Documentação da API do Backend do Catálogo de Produtos'
    },
    servers: [
      { url: `http://localhost:3000${API_PREFIX}`, description: 'Servidor local' }
    ],
    paths: {
      '/operadores-estrangeiros': {
        post: {
          summary: 'Cadastrar operador estrangeiro',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { allOf: [
              { $ref: '#/components/schemas/DadosOperadorEstrangeiro' },
              { type: 'object', required: ['catalogoId', 'paisCodigo', 'nome'] }
            ] } } }
          },
          responses: {
            '201': { description: 'Operador cadastrado' },
            '400': { description: 'Dados do operador inválidos' }
          }
        }
      },
      '/operadores-estrangeiros/{id}': {
        put: {
          summary: 'Atualizar operador estrangeiro',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/DadosOperadorEstrangeiro' } } }
          },
          responses: {
            '200': { description: 'Operador atualizado' },
            '400': { description: 'Dados do operador inválidos' },
            '404': { description: 'Operador não encontrado' },
            '409': { description: 'O operador mudou durante a edição. Recarregue o cadastro.' }
          }
        }
      }
    },
    components: {
      schemas: {
        DadosOperadorEstrangeiro: {
          type: 'object',
          properties: {
            catalogoId: { type: 'integer' },
            paisCodigo: { type: 'string', example: 'BR' },
            nome: { type: 'string' },
            tin: {
              type: 'string', nullable: true,
              description: 'Identificação opcional do próprio operador. Para BR, aceita CPF ou CNPJ válido com ou sem máscara, inclusive CNPJ alfanumérico. Para os demais países, aceita TIN em formato livre. Envie null para apagar a identificação.'
            },
            email: { type: 'string' },
            codigoInterno: { type: 'string' },
            codigoPostal: { type: 'string' },
            logradouro: { type: 'string' },
            cidade: { type: 'string' },
            subdivisaoCodigo: { type: 'string' },
            situacao: { type: 'string', enum: ['RASCUNHO', 'ATIVADO', 'DESATIVADO'] },
            dataReferencia: { type: 'string', format: 'date-time' },
            identificacoesAdicionais: {
              type: 'array',
              items: {
                type: 'object', required: ['numero', 'agenciaEmissoraCodigo'],
                properties: { numero: { type: 'string' }, agenciaEmissoraCodigo: { type: 'string' } }
              }
            }
          }
        },
        // Schemas existentes
        AuthRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string' }
          }
        },
        AuthResponse: {
          type: 'object',
          properties: {
            token: { type: 'string' },
            message: { type: 'string' }
          }
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            email: { type: 'string' },
            name: { type: 'string' },
            role: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' }
          }
        },
        
        // Novos schemas para catálogos
        CatalogoStatus: {
          type: 'string',
          enum: ['ATIVO', 'INATIVO']
        },
        
        Catalogo: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            nome: { type: 'string' },
            cpf_cnpj: { ...documentoCatalogo, nullable: true },
            numero: { type: 'integer' },
            status: { $ref: '#/components/schemas/CatalogoStatus' },
            ultima_alteracao: { type: 'string', format: 'date-time' }
          }
        },
        
        CreateCatalogoRequest: {
          type: 'object',
          required: ['nome', 'status'],
          properties: {
            nome: { type: 'string' },
            cpf_cnpj: documentoCatalogo,
            status: { $ref: '#/components/schemas/CatalogoStatus' }
          }
        },
        
        UpdateCatalogoRequest: {
          type: 'object',
          required: ['nome', 'status'],
          properties: {
            nome: { type: 'string' },
            cpf_cnpj: documentoCatalogo,
            status: { $ref: '#/components/schemas/CatalogoStatus' }
          }
        },

        CertificadoCompatibilidadeStatus: {
          type: 'string',
          enum: ['NAO_VERIFICADO', 'COMPATIVEL', 'CORRIGIDO_AUTOMATICAMENTE']
        },

        Certificado: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            nome: { type: 'string' },
            compatibilidadeStatus: { $ref: '#/components/schemas/CertificadoCompatibilidadeStatus' },
            validadoEm: { type: 'string', format: 'date-time', nullable: true },
            detalheValidacao: { type: 'string', nullable: true }
          }
        },

        UploadCertificadoRequest: {
          type: 'object',
          required: ['nome', 'fileContent', 'password'],
          properties: {
            nome: { type: 'string' },
            fileContent: { type: 'string', description: 'Conteudo do .pfx em base64' },
            password: { type: 'string' },
            tentarCorrigir: { type: 'boolean', default: true }
          }
        },

        UploadCertificadoError: {
          type: 'object',
          properties: {
            code: {
              type: 'string',
              enum: [
                'CERTIFICADO_SENHA_INVALIDA',
                'CERTIFICADO_INCOMPATIVEL',
                'CERTIFICADO_INVALIDO',
                'CERTIFICADO_CORRECAO_FALHOU'
              ]
            },
            error: { type: 'string' }
          }
        }
      },
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: ['./src/routes/*.ts']
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

export function setupSwagger(app: Express) {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}
