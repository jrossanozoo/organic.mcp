import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import express, { Request, Response } from 'express';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { ContextDetector } from './utils/context-detector';
import { KnowledgeSearch } from './utils/knowledge-search';
import { ToolsHandler } from './handlers/tools';
import { ResourcesHandler } from './handlers/resources';
import { PromptsHandler } from './handlers/prompts';
import { BusinessLine, MCPConfig } from './types';

/**
 * Servidor MCP para el repositorio de conocimiento corporativo Organic/Lince
 */
class OrganicMCPServer {
  private server: Server;
  private contextDetector: ContextDetector;
  private knowledgeSearch: KnowledgeSearch;
  private toolsHandler: ToolsHandler;
  private resourcesHandler: ResourcesHandler;
  private promptsHandler: PromptsHandler;
  private config: MCPConfig;
  private sessions: Map<string, { server: Server; transport: SSEServerTransport }> = new Map();

  constructor() {
    // Configuración por defecto
    this.config = {
      server: {
        name: 'zoocode-mcp-organic',
        version: '1.0.0',
        port: parseInt(process.env.PORT || '3101', 10)
      },
      knowledge: {
        basePath: process.env.KNOWLEDGE_BASE_PATH || './src/knowledge',
        indexingEnabled: true,
        cacheTimeout: 300000 // 5 minutos
      },
      detection: {
        rules: [],
        defaultBusinessLine: (process.env.DEFAULT_BUSINESS_LINE as BusinessLine) || 'organic'
      },
      logging: {
        level: (process.env.LOG_LEVEL as any) || 'info',
        file: process.env.LOG_FILE
      }
    };

    // Inicializar componentes
    this.contextDetector = new ContextDetector();
    this.knowledgeSearch = new KnowledgeSearch(this.config.knowledge.basePath);
    this.promptsHandler = new PromptsHandler(this.knowledgeSearch);
    this.toolsHandler = new ToolsHandler(
      this.contextDetector,
      this.knowledgeSearch,
      this.promptsHandler
    );
    this.resourcesHandler = new ResourcesHandler(
      this.knowledgeSearch,
      this.config.knowledge.basePath
    );

    // Crear servidor MCP base (usado solo en modo stdio)
    this.server = new Server(
      {
        name: this.config.server.name,
        version: this.config.server.version,
      },
      {
        capabilities: {
          tools: {},
          resources: {},
          prompts: {},
        },
      }
    );

    this.setupHandlers(this.server);
  }

  /**
   * Crea una nueva instancia de Server MCP con todos los handlers registrados.
   * Cada conexión SSE obtiene su propia instancia para soportar múltiples clientes.
   */
  private createServerInstance(): Server {
    const srv = new Server(
      { name: this.config.server.name, version: this.config.server.version },
      { capabilities: { tools: {}, resources: {}, prompts: {} } }
    );
    this.setupHandlers(srv);
    return srv;
  }

  /**
   * Configura los manejadores del servidor MCP
   */
  private setupHandlers(srv: Server): void {
    // Manejador de herramientas
    srv.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = this.toolsHandler.getAvailableTools();
      return { tools };
    });

    srv.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const toolRequest = {
          name: request.params.name,
          arguments: request.params.arguments || {}
        };
        
        const result = await this.toolsHandler.executeTool(toolRequest);
        return {
          content: result.content
        };
      } catch (error) {
        return {
          content: [{
            type: 'text' as const,
            text: `Error executing tool: ${error instanceof Error ? error.message : String(error)}`
          }],
          isError: true
        };
      }
    });

    // Manejador de recursos
    srv.setRequestHandler(ListResourcesRequestSchema, async () => {
      const resources = await this.resourcesHandler.listResources();
      return { resources };
    });

    srv.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;
      const resource = await this.resourcesHandler.getResource(uri);
      
      return {
        contents: [
          {
            uri,
            mimeType: resource.mimeType,
            text: resource.content,
          },
        ],
      };
    });

    // Manejador de prompts
    srv.setRequestHandler(ListPromptsRequestSchema, async () => {
      const prompts = this.promptsHandler.getAvailablePrompts();
      return { prompts };
    });

    srv.setRequestHandler(GetPromptRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      
      // Determinar línea de negocio
      let businessLine: BusinessLine = this.config.detection.defaultBusinessLine;
      if (args?.businessLine) {
        businessLine = args.businessLine as BusinessLine;
      } else if (args?.projectPath) {
        const context = await this.contextDetector.detectContext(args.projectPath);
        businessLine = context.businessLine;
      }

      let prompt: string;
      
      switch (name) {
        case 'context-prompt':
          const contextPrompt = await this.promptsHandler.getContextPrompt(businessLine);
          prompt = contextPrompt.prompt;
          break;
          
        case 'architecture-prompt':
        case 'debugging-prompt':
        case 'testing-prompt':
        case 'security-prompt':
        case 'performance-prompt':
          const promptType = name.replace('-prompt', '') as any;
          prompt = await this.promptsHandler.getSpecificPrompt(
            businessLine,
            promptType,
            args?.context
          );
          break;
          
        default:
          throw new Error(`Unknown prompt: ${name}`);
      }

      return {
        description: `Prompt contextual para ${businessLine}`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: prompt,
            },
          },
        ],
      };
    });

    // Manejador de errores
    srv.onerror = (error) => {
      console.error('[MCP Error]', error);
    };
  }

  private setupProcessHandlers(): void {
    process.on('SIGINT', async () => {
      await this.server.close();
      process.exit(0);
    });
  }

  /**
   * Inicia el servidor MCP
   * Modo HTTP/SSE cuando TRANSPORT=http (ideal para Docker / red)
   * Modo StdIO por defecto (para uso local con VS Code)
   */
  async start(): Promise<void> {
    const transport = process.env.TRANSPORT || 'stdio';

    this.setupProcessHandlers();

    if (transport === 'http') {
      await this.startHttpServer();
    } else {
      const stdioTransport = new StdioServerTransport();
      await this.server.connect(stdioTransport);
      console.error(`Servidor MCP Organic iniciado (StdIO) - ${this.config.server.name} v${this.config.server.version}`);
      console.error(`Base de conocimiento: ${this.config.knowledge.basePath}`);
      console.error(`Línea de negocio por defecto: ${this.config.detection.defaultBusinessLine}`);
    }
  }

  /**
   * Inicia el servidor en modo HTTP con SSE — para exposición en red (Docker)
   */
  private async startHttpServer(): Promise<void> {
    const app = express();
    app.use(express.json());

    const port = this.config.server.port;

    // Health check endpoint
    app.get('/health', (_req: Request, res: Response) => {
      res.json({
        status: 'ok',
        server: this.config.server.name,
        version: this.config.server.version,
        transport: 'http/sse',
        defaultBusinessLine: this.config.detection.defaultBusinessLine,
        timestamp: new Date().toISOString()
      });
    });

    // SSE endpoint — cada cliente obtiene su propia sesión aislada
    app.get('/sse', async (_req: Request, res: Response) => {
      const sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const sseTransport = new SSEServerTransport(`/messages?sessionId=${sessionId}`, res);
      const srvInstance = this.createServerInstance();

      this.sessions.set(sessionId, { server: srvInstance, transport: sseTransport });
      console.error(`[MCP SSE] Nueva sesión: ${sessionId} (activas: ${this.sessions.size})`);

      res.on('close', () => {
        this.sessions.delete(sessionId);
        console.error(`[MCP SSE] Sesión cerrada: ${sessionId} (activas: ${this.sessions.size})`);
      });

      await srvInstance.connect(sseTransport);
    });

    // Messages endpoint — enruta al transport correcto por sessionId
    app.post('/messages', async (req: Request, res: Response) => {
      const sessionId = req.query.sessionId as string;
      const session = sessionId ? this.sessions.get(sessionId) : undefined;

      if (!session) {
        res.status(503).json({ error: 'Sesión no encontrada. Reconectá a /sse.' });
        return;
      }
      await session.transport.handlePostMessage(req, res);
    });

    await new Promise<void>((resolve) => {
      app.listen(port, () => {
        console.error(`\n[MCP HTTP] Servidor MCP Organic iniciado`);
        console.error(`[MCP HTTP] Servidor: ${this.config.server.name} v${this.config.server.version}`);
        console.error(`[MCP HTTP] Puerto: ${port}`);
        console.error(`[MCP HTTP] SSE endpoint:    http://localhost:${port}/sse`);
        console.error(`[MCP HTTP] Health check:    http://localhost:${port}/health`);
        console.error(`[MCP HTTP] Multi-cliente:   SI (sesiones aisladas)`);
        console.error(`[MCP HTTP] Knowledge base:  ${this.config.knowledge.basePath}`);
        resolve();
      });
    });
  }

  /**
   * Detiene el servidor MCP
   */
  async stop(): Promise<void> {
    for (const { server: srv } of this.sessions.values()) {
      await srv.close();
    }
    this.sessions.clear();
    await this.server.close();
  }

  /**
   * Actualiza la configuración del servidor
   */
  updateConfig(newConfig: Partial<MCPConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    // Reinicializar componentes si es necesario
    if (newConfig.knowledge?.basePath) {
      this.knowledgeSearch = new KnowledgeSearch(newConfig.knowledge.basePath);
      this.resourcesHandler = new ResourcesHandler(
        this.knowledgeSearch,
        newConfig.knowledge.basePath
      );
    }
  }

  /**
   * Obtiene información del estado del servidor
   */
  getServerInfo(): {
    config: MCPConfig;
    uptime: number;
    businessLines: BusinessLine[];
    stats: {
      tools: number;
      resources: number;
      prompts: number;
    };
  } {
    return {
      config: this.config,
      uptime: process.uptime(),
      businessLines: ['organic', 'lince'],
      stats: {
        tools: this.toolsHandler.getAvailableTools().length,
        resources: 0, // Se calculará dinámicamente
        prompts: this.promptsHandler.getAvailablePrompts().length
      }
    };
  }

  /**
   * Invalida el cache del repositorio de conocimiento
   */
  invalidateKnowledgeCache(businessLine?: BusinessLine): void {
    this.knowledgeSearch.invalidateCache(businessLine);
  }

  /**
   * Agrega una regla personalizada de detección
   */
  addDetectionRule(rule: any): void {
    this.contextDetector.addDetectionRule(rule);
  }
}

// Función principal para ejecutar el servidor
async function main(): Promise<void> {
  const server = new OrganicMCPServer();
  
  try {
    await server.start();
  } catch (error) {
    console.error('Error starting MCP server:', error);
    process.exit(1);
  }
}

// Ejecutar si es el archivo principal
if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { OrganicMCPServer };
