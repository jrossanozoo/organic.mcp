import express, { Request, Response } from 'express';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { ResourcesHandler } from './handlers/resources';
import { PromptsHandler } from './handlers/prompts';
import { ToolsHandler } from './handlers/tools';
import { BUSINESS_LINES, BusinessLine, DetectionRule, MCPConfig, PromptType } from './types';
import { ContextDetector } from './utils/context-detector';
import { KnowledgeSearch } from './utils/knowledge-search';

type HttpSession = {
  server: Server;
  transport: SSEServerTransport;
};

/**
 * Servidor MCP para el repositorio de conocimiento corporativo Dragon2028/Organic/Lince.
 */
class OrganicMCPServer {
  private server: Server;
  private contextDetector: ContextDetector;
  private knowledgeSearch: KnowledgeSearch;
  private toolsHandler: ToolsHandler;
  private resourcesHandler: ResourcesHandler;
  private promptsHandler: PromptsHandler;
  private config: MCPConfig;
  private sessions: Map<string, HttpSession> = new Map();

  constructor() {
    const configuredPort = Number.parseInt(process.env.PORT || '', 10);

    this.config = {
      server: {
        name: process.env.SERVER_NAME || 'zoocode-mcp-organic',
        version: process.env.SERVER_VERSION || '1.0.0',
        port: Number.isFinite(configuredPort) ? configuredPort : 3000,
      },
      knowledge: {
        basePath: process.env.KNOWLEDGE_BASE_PATH || './src/knowledge',
        indexingEnabled: true,
        cacheTimeout: 300000,
      },
      detection: {
        rules: [],
        defaultBusinessLine: (process.env.DEFAULT_BUSINESS_LINE as BusinessLine) || 'dragon2028',
      },
      logging: {
        level: (process.env.LOG_LEVEL as MCPConfig['logging']['level']) || 'info',
        file: process.env.LOG_FILE,
      },
    };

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

    this.server = this.createServerInstance();
    this.setupProcessHandlers();
  }

  private createServerInstance(): Server {
    const server = new Server(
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

    this.setupHandlers(server);

    return server;
  }

  /**
   * Configura los manejadores del servidor MCP.
   */
  private setupHandlers(server: Server): void {
    server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = this.toolsHandler.getAvailableTools();
      return { tools };
    });

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const toolRequest = {
          name: request.params.name,
          arguments: request.params.arguments || {},
        };

        const result = await this.toolsHandler.executeTool(toolRequest);
        return {
          content: result.content,
        };
      } catch (error) {
        return {
          content: [{
            type: 'text' as const,
            text: `Error executing tool: ${error instanceof Error ? error.message : String(error)}`,
          }],
          isError: true,
        };
      }
    });

    server.setRequestHandler(ListResourcesRequestSchema, async () => {
      const resources = await this.resourcesHandler.listResources();
      return { resources };
    });

    server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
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

    server.setRequestHandler(ListPromptsRequestSchema, async () => {
      const prompts = this.promptsHandler.getAvailablePrompts();
      return { prompts };
    });

    server.setRequestHandler(GetPromptRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      let businessLine: BusinessLine = this.config.detection.defaultBusinessLine;
      let projectContext;
      if (args?.businessLine) {
        businessLine = args.businessLine as BusinessLine;
      } else if (args?.projectPath) {
        projectContext = await this.contextDetector.detectContext(args.projectPath);
        businessLine = projectContext.businessLine;
      }

      let prompt: string;

      switch (name) {
        case 'context-prompt': {
          const contextPrompt = await this.promptsHandler.getContextPrompt(
            businessLine,
            projectContext,
            true,
            args?.targetPath
          );
          prompt = contextPrompt.prompt;
          break;
        }
        case 'architecture-prompt':
        case 'workspace-analysis-prompt':
        case 'implementation-prompt':
        case 'business-rules-prompt':
        case 'migration-prompt':
        case 'debugging-prompt':
        case 'testing-prompt':
        case 'security-prompt':
        case 'performance-prompt':
        case 'test-generation-prompt':
        case 'lambda-generation-prompt': {
          const promptType = name.replace('-prompt', '') as PromptType;
          prompt = await this.promptsHandler.getSpecificPrompt(
            businessLine,
            promptType,
            args?.context,
            projectContext,
            args?.targetPath
          );
          break;
        }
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

    server.onerror = (error) => {
      console.error('[MCP Error]', error);
    };
  }

  private setupProcessHandlers(): void {
    process.on('SIGINT', async () => {
      await this.stop();
      process.exit(0);
    });
  }

  /**
   * Inicia el servidor MCP.
   */
  async start(): Promise<void> {
    const transportMode = process.env.TRANSPORT || 'stdio';

    if (transportMode === 'http') {
      await this.startHttpServer();
      return;
    }

    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    console.error(`Servidor MCP de conocimiento iniciado (stdio) - ${this.config.server.name} v${this.config.server.version}`);
    console.error(`Base de conocimiento: ${this.config.knowledge.basePath}`);
    console.error(`Línea de negocio por defecto: ${this.config.detection.defaultBusinessLine}`);
  }

  /**
   * Inicia el servidor en modo HTTP/SSE para acceso remoto.
   */
  private async startHttpServer(): Promise<void> {
    const app = express();
    const port = this.config.server.port;

    app.get('/health', (_req: Request, res: Response) => {
      res.json({
        status: 'ok',
        server: this.config.server.name,
        version: this.config.server.version,
        transport: 'http/sse',
        activeSessions: this.sessions.size,
        port,
        timestamp: new Date().toISOString(),
      });
    });

    app.get('/sse', async (_req: Request, res: Response) => {
      const server = this.createServerInstance();
      const transport = new SSEServerTransport('/messages', res);
      const sessionId = transport.sessionId;

      this.sessions.set(sessionId, { server, transport });
      console.error(`[MCP HTTP] Sesión abierta: ${sessionId} | activas=${this.sessions.size}`);

      res.on('close', async () => {
        this.sessions.delete(sessionId);
        await server.close();
        console.error(`[MCP HTTP] Sesión cerrada: ${sessionId} | activas=${this.sessions.size}`);
      });

      await server.connect(transport);
    });

    app.post('/messages', async (req: Request, res: Response) => {
      const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
      const session = sessionId ? this.sessions.get(sessionId) : undefined;

      if (!session) {
        res.status(404).json({ error: 'SSE session not found. Connect to /sse first.' });
        return;
      }

      await session.transport.handlePostMessage(req, res);
    });

    await new Promise<void>((resolve) => {
      app.listen(port, '0.0.0.0', () => {
        console.error(`[MCP HTTP] Servidor ${this.config.server.name} v${this.config.server.version}`);
        console.error(`[MCP HTTP] Escuchando en 0.0.0.0:${port}`);
        console.error(`[MCP HTTP] SSE endpoint: http://localhost:${port}/sse`);
        console.error(`[MCP HTTP] Health: http://localhost:${port}/health`);
        resolve();
      });
    });
  }

  /**
   * Detiene el servidor MCP.
   */
  async stop(): Promise<void> {
    for (const session of this.sessions.values()) {
      await session.server.close();
    }
    this.sessions.clear();
    await this.server.close();
  }

  /**
   * Actualiza la configuración del servidor.
   */
  updateConfig(newConfig: Partial<MCPConfig>): void {
    this.config = { ...this.config, ...newConfig };

    if (newConfig.knowledge?.basePath) {
      this.contextDetector = new ContextDetector(newConfig.knowledge.basePath);
      this.knowledgeSearch = new KnowledgeSearch(newConfig.knowledge.basePath);
      this.promptsHandler = new PromptsHandler(this.knowledgeSearch);
      this.toolsHandler = new ToolsHandler(
        this.contextDetector,
        this.knowledgeSearch,
        this.promptsHandler
      );
      this.resourcesHandler = new ResourcesHandler(
        this.knowledgeSearch,
        newConfig.knowledge.basePath
      );
      this.server = this.createServerInstance();
    }
  }

  /**
   * Obtiene información del estado del servidor.
   */
  getServerInfo(): {
    config: MCPConfig;
    uptime: number;
    businessLines: BusinessLine[];
    stats: {
      tools: number;
      resources: number;
      prompts: number;
      activeSessions: number;
    };
  } {
    return {
      config: this.config,
      uptime: process.uptime(),
      businessLines: [...BUSINESS_LINES],
      stats: {
        tools: this.toolsHandler.getAvailableTools().length,
        resources: 0,
        prompts: this.promptsHandler.getAvailablePrompts().length,
        activeSessions: this.sessions.size,
      },
    };
  }

  invalidateKnowledgeCache(businessLine?: BusinessLine): void {
    this.knowledgeSearch.invalidateCache(businessLine);
  }

  addDetectionRule(rule: DetectionRule): void {
    this.contextDetector.addDetectionRule(rule);
  }
}

async function main(): Promise<void> {
  const server = new OrganicMCPServer();

  try {
    await server.start();
  } catch (error) {
    console.error('Error starting MCP server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { OrganicMCPServer };
