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
    components: {
      schemas: {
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
