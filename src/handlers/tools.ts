import { ToolRequest, ToolResponse, BusinessLine, BUSINESS_LINES, PromptType, TestGenerationRequest, LambdaGenerationRequest, GeneratedContent, FoxProTestGroupRequest, FoxProTestMethodRequest, PersistentEntityAttributeRequest } from '../types';
import { AdnDefinitionManager } from '../utils/adn-definition-manager';
import { ContextDetector } from '../utils/context-detector';
import { assessProtectedFileTarget, PROTECTED_FOXPRO_RULE_SUMMARY } from '../utils/foxpro-file-protection';
import { FoxProGuidelinesValidator } from '../utils/foxpro-guidelines';
import { KnowledgeSearch } from '../utils/knowledge-search';
import { PromptsHandler } from './prompts';

/**
 * Manejador de herramientas MCP para el repositorio de conocimiento corporativo
 */
export class ToolsHandler {
  private contextDetector: ContextDetector;
  private knowledgeSearch: KnowledgeSearch;
  private promptsHandler: PromptsHandler;
  private foxproValidator: FoxProGuidelinesValidator;
  private adnDefinitionManager: AdnDefinitionManager;

  constructor(
    contextDetector: ContextDetector,
    knowledgeSearch: KnowledgeSearch,
    promptsHandler: PromptsHandler
  ) {
    this.contextDetector = contextDetector;
    this.knowledgeSearch = knowledgeSearch;
    this.promptsHandler = promptsHandler;
    this.foxproValidator = new FoxProGuidelinesValidator();
    this.adnDefinitionManager = new AdnDefinitionManager();
  }

  /**
   * Lista todas las herramientas disponibles
   */
  getAvailableTools() {
    const businessLineEnum = [...BUSINESS_LINES];
    const promptTypes: PromptType[] = [
      'architecture',
      'workspace-analysis',
      'implementation',
      'business-rules',
      'migration',
      'debugging',
      'testing',
      'security',
      'performance',
      'test-generation',
      'lambda-generation'
    ];

    return [
      {
        name: 'detect-business-line',
        description: 'Detecta automáticamente la línea de negocio basándose en el proyecto actual',
        inputSchema: {
          type: 'object',
          properties: {
            projectPath: {
              type: 'string',
              description: 'Ruta del proyecto a analizar'
            }
          },
          required: ['projectPath']
        }
      },
      {
        name: 'analyze-dragon-workspace',
        description: 'Analiza un workspace dovfp/Dragon2028 y resume solución, proyectos, referencias y rutas BusinessLogic accesibles',
        inputSchema: {
          type: 'object',
          properties: {
            workspacePath: {
              type: 'string',
              description: 'Ruta del workspace, carpeta de solución o archivo .vfpsln a analizar'
            }
          },
          required: ['workspacePath']
        }
      },
      {
        name: 'evaluate-edit-target',
        description: 'Determina si una ruta objetivo es editable o si está protegida por la regla generados/din_*.prg',
        inputSchema: {
          type: 'object',
          properties: {
            targetPath: {
              type: 'string',
              description: 'Ruta completa o nombre del archivo a evaluar'
            },
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio asociada al análisis',
              default: 'dragon2028'
            }
          },
          required: ['targetPath']
        }
      },
      {
        name: 'add-persistent-entity-attribute',
        description: 'Busca la definición ADN/XML de una entidad persistente, analiza tabla e impacto, y agrega el atributo en XML cuando existe',
        inputSchema: {
          type: 'object',
          properties: {
            workspacePath: {
              type: 'string',
              description: 'Ruta del workspace o solución donde buscar ADN/XML/DBF'
            },
            entityName: {
              type: 'string',
              description: 'Nombre de la entidad a modificar (ej: factura, cliente, articulo)'
            },
            attributeName: {
              type: 'string',
              description: 'Nombre del atributo persistente a agregar'
            },
            attributeType: {
              type: 'string',
              description: 'Tipo o dominio base del atributo'
            },
            domainName: {
              type: 'string',
              description: 'Dominio opcional del atributo'
            },
            columnName: {
              type: 'string',
              description: 'Nombre opcional de la columna persistida'
            },
            description: {
              type: 'string',
              description: 'Descripción funcional del atributo'
            },
            purpose: {
              type: 'string',
              description: 'Contexto para inferir si alta debe ser true o false'
            },
            visibleInForm: {
              type: 'boolean',
              description: 'Override explícito para alta según visibilidad/edición en formulario'
            },
            applyChanges: {
              type: 'boolean',
              description: 'Si true, escribe cambios en XML cuando encuentra la definición',
              default: false
            },
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio asociada al cambio',
              default: 'dragon2028'
            }
          },
          required: ['workspacePath', 'entityName', 'attributeName', 'attributeType']
        }
      },
      {
        name: 'get-context-prompt',
        description: 'Obtiene el prompt contextual específico para una línea de negocio',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio (dragon2028, organic o lince)'
            },
            projectPath: {
              type: 'string',
              description: 'Ruta del proyecto para contexto adicional'
            },
            targetPath: {
              type: 'string',
              description: 'Ruta objetivo del archivo que se pretende evaluar, sugerir o modificar'
            },
            includeKnowledge: {
              type: 'boolean',
              description: 'Si incluir conocimiento específico en el prompt',
              default: true
            }
          }
        }
      },
      {
        name: 'search-knowledge',
        description: 'Busca en el repositorio de conocimiento de una línea de negocio específica',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio donde buscar'
            },
            query: {
              type: 'string',
              description: 'Términos de búsqueda'
            },
            category: {
              type: 'string',
              description: 'Categoría específica de conocimiento (architecture, standards, best-practices, context, templates, etc.)'
            },
            limit: {
              type: 'number',
              description: 'Límite de resultados',
              default: 10
            }
          },
          required: ['businessLine', 'query']
        }
      },
      {
        name: 'get-best-practices',
        description: 'Obtiene mejores prácticas específicas por tecnología y línea de negocio',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            technology: {
              type: 'string',
              description: 'Tecnología específica (ej: React, Node.js, Python)'
            }
          },
          required: ['businessLine']
        }
      },
      {
        name: 'get-architectural-patterns',
        description: 'Obtiene patrones arquitectónicos recomendados para una línea de negocio',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            projectType: {
              type: 'string',
              description: 'Tipo de proyecto (web, api, mobile, etc.)'
            }
          },
          required: ['businessLine']
        }
      },
      {
        name: 'validate-code-standards',
        description: 'Valida si el código proporcionado sigue los estándares de la línea de negocio',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            code: {
              type: 'string',
              description: 'Código a validar'
            },
            language: {
              type: 'string',
              description: 'Lenguaje de programación del código'
            },
            targetPath: {
              type: 'string',
              description: 'Ruta objetivo del archivo asociado al código'
            }
          },
          required: ['businessLine', 'code', 'language']
        }
      },
      {
        name: 'validate-foxpro-guidelines',
        description: 'Valida lineamientos FoxPro/Organic/Dragon2028 sobre un snippet o archivo',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio asociada al código',
              default: 'dragon2028'
            },
            code: {
              type: 'string',
              description: 'Código FoxPro a validar'
            },
            requireNote: {
              type: 'boolean',
              description: 'Si debe exigir NOTE como primera línea luego de la firma',
              default: false
            },
            fileName: {
              type: 'string',
              description: 'Nombre de archivo opcional para validar si es generado (ej: din_entidad.prg)'
            },
            targetPath: {
              type: 'string',
              description: 'Ruta completa o relativa del archivo FoxPro a validar'
            }
          },
          required: ['code']
        }
      },
      {
        name: 'get-specific-prompt',
        description: 'Obtiene un prompt especializado para una funcionalidad específica',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            promptType: {
              type: 'string',
              enum: promptTypes,
              description: 'Tipo de prompt especializado'
            },
            context: {
              type: 'string',
              description: 'Contexto adicional para el prompt'
            },
            projectPath: {
              type: 'string',
              description: 'Ruta del proyecto para inferir contexto estructural'
            },
            targetPath: {
              type: 'string',
              description: 'Ruta objetivo del archivo que se pretende evaluar, sugerir o modificar'
            }
          },
          required: ['businessLine', 'promptType']
        }
      },
      {
        name: 'generate-test-structure',
        description: 'Genera estructura base de tests con configuración específica por línea de negocio',
        inputSchema: {
          type: 'object',
          properties: {
            testName: {
              type: 'string',
              description: 'Nombre del test a generar'
            },
            testFileName: {
              type: 'string',
              description: 'Nombre del archivo que agrupa los tests'
            },
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            technology: {
              type: 'string',
              description: 'Tecnología visual foxpro'
            },
            testType: {
              type: 'string',
              enum: ['unit', 'integration', 'e2e'],
              description: 'Tipo de test a generar'
            },
            framework: {
              type: 'string',
              description: 'Framework de testing foxUnit'
            },
            targetFile: {
              type: 'string',
              description: 'Archivo objetivo a testear (opcional)'
            }
          },
          required: ['testName', 'testFileName', 'businessLine', 'technology', 'testType']
        }
      },
      {
        name: 'generate-lambda-function',
        description: 'Genera función lambda basada en parámetros y fórmula específica',
        inputSchema: {
          type: 'object',
          properties: {
            functionName: {
              type: 'string',
              description: 'Nombre de la función lambda'
            },
            parameters: {
              type: 'array',
              description: 'Parámetros de la función',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string', description: 'Nombre del parámetro' },
                  type: { type: 'string', description: 'Tipo del parámetro' },
                  required: { type: 'boolean', description: 'Si es requerido' },
                  description: { type: 'string', description: 'Descripción del parámetro' },
                  defaultValue: { description: 'Valor por defecto' }
                },
                required: ['name', 'type', 'required']
              }
            },
            formula: {
              type: 'string',
              description: 'Fórmula o lógica de la función'
            },
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            runtime: {
              type: 'string',
              enum: ['nodejs', 'python', 'java', 'csharp'],
              description: 'Runtime de la función lambda'
            },
            returnType: {
              type: 'string',
              description: 'Tipo de retorno (opcional)'
            },
            description: {
              type: 'string',
              description: 'Descripción de la función (opcional)'
            }
          },
          required: ['functionName', 'parameters', 'formula', 'businessLine', 'runtime']
        }
      },
      {
        name: 'create-foxpro-test-group',
        description: 'Crea un nuevo grupo de test FoxPro con carpeta test/ y archivo .prg',
        inputSchema: {
          type: 'object',
          properties: {
            testGroupName: {
              type: 'string',
              description: 'Nombre del grupo de test (ej: zTestEnt_ImpoExpo)'
            },
            testDirectory: {
              type: 'string',
              description: 'Directorio base donde crear la carpeta test/'
            },
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            description: {
              type: 'string',
              description: 'Descripción del grupo de test (opcional)'
            }
          },
          required: ['testGroupName', 'testDirectory', 'businessLine']
        }
      },
      {
        name: 'add-foxpro-test-method',
        description: 'Agrega un nuevo método de test a un archivo FoxPro existente',
        inputSchema: {
          type: 'object',
          properties: {
            testFileName: {
              type: 'string',
              description: 'Nombre del archivo .prg donde agregar el método'
            },
            methodName: {
              type: 'string',
              description: 'Nombre del método de test (ej: zTestU_ValidarTotalFactura)'
            },
            testDirectory: {
              type: 'string',
              description: 'Directorio donde está ubicado el archivo de test'
            },
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            },
            description: {
              type: 'string',
              description: 'Descripción del método de test (opcional)'
            }
          },
          required: ['testFileName', 'methodName', 'testDirectory', 'businessLine']
        }
      },
      {
        name: 'get-knowledge-statistics',
        description: 'Obtiene estadísticas del repositorio de conocimiento',
        inputSchema: {
          type: 'object',
          properties: {
            businessLine: {
              type: 'string',
              enum: businessLineEnum,
              description: 'Línea de negocio'
            }
          },
          required: ['businessLine']
        }
      }
    ];
  }

  /**
   * Ejecuta una herramienta específica
   */
  async executeTool(request: ToolRequest): Promise<ToolResponse> {
    try {
      switch (request.name) {
        case 'detect-business-line':
          return await this.detectBusinessLine(request.arguments);

        case 'analyze-dragon-workspace':
          return await this.analyzeDragonWorkspace(request.arguments);

        case 'evaluate-edit-target':
          return await this.evaluateEditTarget(request.arguments);

        case 'add-persistent-entity-attribute':
          return await this.addPersistentEntityAttribute(request.arguments);
        
        case 'get-context-prompt':
          return await this.getContextPrompt(request.arguments);
        
        case 'search-knowledge':
          return await this.searchKnowledge(request.arguments);
        
        case 'get-best-practices':
          return await this.getBestPractices(request.arguments);
        
        case 'get-architectural-patterns':
          return await this.getArchitecturalPatterns(request.arguments);
        
        case 'validate-code-standards':
          return await this.validateCodeStandards(request.arguments);

        case 'validate-foxpro-guidelines':
          return await this.validateFoxProGuidelines(request.arguments);
        
        case 'get-specific-prompt':
          return await this.getSpecificPrompt(request.arguments);
        
        case 'get-knowledge-statistics':
          return await this.getKnowledgeStatistics(request.arguments);
        
        case 'generate-test-structure':
          return await this.generateTestStructure(request.arguments);
        
        case 'generate-lambda-function':
          return await this.generateLambdaFunction(request.arguments);
        
        case 'create-foxpro-test-group':
          return await this.createFoxProTestGroup(request.arguments);
        
        case 'add-foxpro-test-method':
          return await this.addFoxProTestMethod(request.arguments);
        
        default:
          throw new Error(`Unknown tool: ${request.name}`);
      }
    } catch (error) {
      return {
        content: [{
          type: 'text',
          text: `Error executing tool ${request.name}: ${error instanceof Error ? error.message : String(error)}`
        }]
      };
    }
  }

  /**
   * Detecta la línea de negocio del proyecto
   */
  private async detectBusinessLine(args: any): Promise<ToolResponse> {
    const { projectPath } = args;
    
    if (!projectPath) {
      throw new Error('projectPath is required');
    }

    const context = await this.contextDetector.detectContext(projectPath);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          businessLine: context.businessLine,
          confidence: context.confidence,
          projectType: context.projectType,
          technologies: context.technologies,
          projectPath: context.projectPath,
          solutionFiles: context.solutionFiles,
          markers: context.markers,
          recommendations: this.getDetectionRecommendations(context)
        }, null, 2)
      }]
    };
  }

  /**
   * Analiza un workspace Dragon2028 / dovfp.
   */
  private async analyzeDragonWorkspace(args: any): Promise<ToolResponse> {
    const { workspacePath } = args;

    if (!workspacePath) {
      throw new Error('workspacePath is required');
    }

    const context = await this.contextDetector.detectContext(workspacePath);
    const analysis = await this.contextDetector.analyzeDragonWorkspace(workspacePath);

    if (!analysis) {
      throw new Error('No se encontró ninguna solución .vfpsln en la ruta indicada.');
    }

    const relatedKnowledge = await this.knowledgeSearch.search(
      'dragon2028',
      'workspace solution businesslogic appreference generated hooks',
      'architecture',
      5
    );

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          detectedContext: context,
          analysis,
          recommendations: this.buildDragonWorkspaceRecommendations(analysis),
          relatedKnowledge: relatedKnowledge.items.map((item) => ({
            title: item.title,
            description: item.description,
            category: item.category
          }))
        }, null, 2)
      }]
    };
  }

  /**
   * Evalúa si una ruta puede usarse como destino de edición.
   */
  private async evaluateEditTarget(args: any): Promise<ToolResponse> {
    const { targetPath, businessLine } = args;

    if (!targetPath) {
      throw new Error('targetPath is required');
    }

    const targetAssessment = assessProtectedFileTarget(targetPath);

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          businessLine: businessLine || null,
          targetPath,
          editable: !targetAssessment.isProtected,
          targetAssessment,
          rule: PROTECTED_FOXPRO_RULE_SUMMARY,
          nextStep: targetAssessment.isProtected
            ? 'Redirigir cambios a BusinessLogic, Hooks, clases ent_* o a la fuente de generación.'
            : 'Confirmar igualmente que el cambio pertenece a una capa editable antes de modificar el archivo.'
        }, null, 2)
      }]
    };
  }

  /**
   * Agrega o analiza un atributo persistente en definiciones ADN/XML.
   */
  private async addPersistentEntityAttribute(args: any): Promise<ToolResponse> {
    const request: PersistentEntityAttributeRequest = {
      businessLine: args.businessLine || 'dragon2028',
      workspacePath: args.workspacePath,
      entityName: args.entityName,
      attributeName: args.attributeName,
      attributeType: args.attributeType,
      domainName: args.domainName,
      columnName: args.columnName,
      description: args.description,
      purpose: args.purpose,
      visibleInForm: args.visibleInForm,
      applyChanges: args.applyChanges === true,
    };

    if (!request.workspacePath || !request.entityName || !request.attributeName || !request.attributeType) {
      throw new Error('workspacePath, entityName, attributeName, and attributeType are required');
    }

    const result = await this.adnDefinitionManager.addPersistentAttribute(request);
    const relatedKnowledge = await this.knowledgeSearch.search(
      request.businessLine,
      'ADN XML DBF entidad atributos tabla alta formulario persistencia',
      'best-practices',
      5
    );

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          ...result,
          relatedKnowledge: relatedKnowledge.items.map((item) => ({
            title: item.title,
            description: item.description,
            category: item.category,
          })),
        }, null, 2)
      }]
    };
  }

  /**
   * Obtiene el prompt contextual
   */
  private async getContextPrompt(args: any): Promise<ToolResponse> {
    const { businessLine, projectPath, targetPath, includeKnowledge = true } = args;

    let projectContext;
    if (projectPath) {
      projectContext = await this.contextDetector.detectContext(projectPath);
    }

    const resolvedBusinessLine = businessLine || projectContext?.businessLine;
    if (!resolvedBusinessLine) {
      throw new Error('businessLine or projectPath is required');
    }

    const contextPrompt = await this.promptsHandler.getContextPrompt(
      resolvedBusinessLine,
      projectContext,
      includeKnowledge,
      targetPath
    );

    return {
      content: [{
        type: 'text',
        text: contextPrompt.prompt
      }]
    };
  }

  /**
   * Busca en el repositorio de conocimiento
   */
  private async searchKnowledge(args: any): Promise<ToolResponse> {
    const { businessLine, query, category, limit = 10 } = args;
    
    if (!businessLine || !query) {
      throw new Error('businessLine and query are required');
    }

    const results = await this.knowledgeSearch.search(businessLine, query, category, limit);
    
    const formattedResults = results.items.map(item => ({
      id: item.id,
      title: item.title,
      description: item.description,
      category: item.category,
      tags: item.tags,
      content: item.content.substring(0, 500) + (item.content.length > 500 ? '...' : ''),
      examples: item.examples
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          query,
          businessLine,
          totalResults: results.totalCount,
          results: formattedResults
        }, null, 2)
      }]
    };
  }

  /**
   * Obtiene mejores prácticas
   */
  private async getBestPractices(args: any): Promise<ToolResponse> {
    const { businessLine, technology } = args;
    
    if (!businessLine) {
      throw new Error('businessLine is required');
    }

    const practices = await this.knowledgeSearch.getBestPractices(businessLine, technology);
    
    const formattedPractices = practices.map(practice => ({
      title: practice.title,
      description: practice.description,
      tags: practice.tags,
      content: practice.content,
      examples: practice.examples
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          businessLine,
          technology,
          bestPractices: formattedPractices
        }, null, 2)
      }]
    };
  }

  /**
   * Obtiene patrones arquitectónicos
   */
  private async getArchitecturalPatterns(args: any): Promise<ToolResponse> {
    const { businessLine, projectType } = args;
    
    if (!businessLine) {
      throw new Error('businessLine is required');
    }

    const patterns = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, 'architecture');
    
    let filteredPatterns = patterns;
    if (projectType) {
      filteredPatterns = patterns.filter(pattern => 
        pattern.tags.some(tag => tag.toLowerCase().includes(projectType.toLowerCase())) ||
        pattern.content.toLowerCase().includes(projectType.toLowerCase())
      );
    }

    const formattedPatterns = filteredPatterns.map(pattern => ({
      title: pattern.title,
      description: pattern.description,
      tags: pattern.tags,
      content: pattern.content,
      examples: pattern.examples,
      relatedItems: pattern.relatedItems
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          businessLine,
          projectType,
          architecturalPatterns: formattedPatterns
        }, null, 2)
      }]
    };
  }

  /**
   * Valida estándares de código
   */
  private async validateCodeStandards(args: any): Promise<ToolResponse> {
    const { businessLine, code, language } = args;
    const targetPath = args.targetPath || args.filePath || args.fileName;
    
    if (!businessLine || !code || !language) {
      throw new Error('businessLine, code, and language are required');
    }

    if (language.toLowerCase().includes('foxpro') || businessLine === 'dragon2028' || businessLine === 'organic') {
      return this.validateFoxProGuidelines({ businessLine, code, requireNote: false, fileName: args.fileName, targetPath });
    }

    const standards = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, 'standards');
    const languageStandards = standards.filter(standard => 
      standard.tags.some(tag => tag.toLowerCase().includes(language.toLowerCase()))
    );

    // Aquí podrías implementar validación más sofisticada
    const validationResults = {
      businessLine,
      language,
      codeSnippet: code.substring(0, 200) + (code.length > 200 ? '...' : ''),
      applicableStandards: languageStandards.map(standard => ({
        title: standard.title,
        description: standard.description,
        satisfied: true, // Implementar lógica de validación real
        recommendations: []
      })),
      overallScore: 85, // Implementar cálculo real
      suggestions: [
        'Considera agregar más documentación',
        'Verifica el cumplimiento de naming conventions',
        'Asegúrate de incluir tests unitarios'
      ]
    };

    return {
      content: [{
        type: 'text',
        text: JSON.stringify(validationResults, null, 2)
      }]
    };
  }

  /**
   * Valida lineamientos FoxPro / Dragon2028 / Organic.
   */
  private async validateFoxProGuidelines(args: any): Promise<ToolResponse> {
    const {
      code,
      businessLine = 'dragon2028',
      requireNote = false,
      fileName,
      targetPath
    } = args;

    if (!code) {
      throw new Error('code is required');
    }

    const effectiveTargetPath = targetPath || fileName;
    const targetAssessment = assessProtectedFileTarget(effectiveTargetPath);

    const validation = this.foxproValidator.validate(code, {
      businessLine,
      requireNote,
      fileName,
      targetPath: effectiveTargetPath
    });

    const standards = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, 'standards');

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          businessLine,
          fileName,
          targetPath: effectiveTargetPath,
          editingPolicy: {
            canModify: !targetAssessment.isProtected,
            rule: PROTECTED_FOXPRO_RULE_SUMMARY,
            targetAssessment
          },
          validation,
          referencedStandards: standards.slice(0, 5).map((standard) => ({
            title: standard.title,
            description: standard.description
          }))
        }, null, 2)
      }]
    };
  }

  /**
   * Obtiene prompt específico
   */
  private async getSpecificPrompt(args: any): Promise<ToolResponse> {
    const { businessLine, promptType, context, projectPath, targetPath } = args;
    let projectContext;
    
    if (projectPath) {
      projectContext = await this.contextDetector.detectContext(projectPath);
    }

    const resolvedBusinessLine = businessLine || projectContext?.businessLine;
    if (!resolvedBusinessLine || !promptType) {
      throw new Error('businessLine or projectPath, and promptType are required');
    }

    const specificPrompt = await this.promptsHandler.getSpecificPrompt(
      resolvedBusinessLine,
      promptType,
      context,
      projectContext,
      targetPath
    );

    return {
      content: [{
        type: 'text',
        text: specificPrompt
      }]
    };
  }

  /**
   * Obtiene estadísticas del repositorio
   */
  private async getKnowledgeStatistics(args: any): Promise<ToolResponse> {
    const { businessLine } = args;
    
    if (!businessLine) {
      throw new Error('businessLine is required');
    }

    const stats = await this.knowledgeSearch.getStatistics(businessLine);

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          businessLine,
          statistics: stats,
          lastUpdate: new Date().toISOString()
        }, null, 2)
      }]
    };
  }

  /**
   * Genera recomendaciones basadas en la detección de contexto
   */
  private getDetectionRecommendations(context: any): string[] {
    const recommendations: string[] = [];

    if (context.confidence < 0.5) {
      recommendations.push('La confianza de detección es baja. Considera configurar manualmente la línea de negocio.');
    }

    if (context.technologies.length === 0) {
      recommendations.push('No se detectaron tecnologías específicas. Agrega archivos de configuración para mejor detección.');
    }

    if (context.businessLine === 'dragon2028') {
      recommendations.push('Analiza la solución .vfpsln, el proyecto Organic.BusinessLogic y las soluciones hermanas referenciadas antes de sugerir cambios.');
      recommendations.push('No propongas lambdas ni encadenamiento de métodos; usa patrones válidos de Visual FoxPro.');
      recommendations.push('No modifiques archivos .prg con prefijo din_ dentro de generados u Organic.Generated; busca especializaciones en Hooks o BusinessLogic según corresponda.');
    } else if (context.businessLine === 'organic') {
      recommendations.push('Ubica cada regla en Nucleo, Dibujante, Generadores, Felino o el producto final antes de proponer cambios.');
    } else if (context.businessLine === 'lince') {
      recommendations.push('Aplica el conocimiento específico de Lince y verifica si comparte framework FoxPro con restricciones comunes.');
    }

    return recommendations;
  }

  /**
   * Genera estructura base de tests
   */
  private async generateTestStructure(args: any): Promise<ToolResponse> {
    const { testName, testFileName, businessLine, technology, testType, framework, targetFile } = args;
    
    if (!testName || !testFileName || !businessLine || !technology || !testType) {
      throw new Error('testName, testFileName, businessLine, technology, and testType are required');
    }

    const testRequest: TestGenerationRequest = {
      testName,
      testFileName,
      businessLine,
      technology,
      testType,
      framework,
      targetFile
    };

    const generatedContent = await this.generateTestContent(testRequest);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          generatedFiles: generatedContent,
          instructions: this.getTestInstructions(testRequest),
          businessLineGuidelines: await this.getBusinessLineTestGuidelines(businessLine)
        }, null, 2)
      }]
    };
  }

  /**
   * Genera función lambda
   */
  private async generateLambdaFunction(args: any): Promise<ToolResponse> {
    const { functionName, parameters, formula, businessLine, runtime, returnType, description } = args;
    
    if (!functionName || !parameters || !formula || !businessLine || !runtime) {
      throw new Error('functionName, parameters, formula, businessLine, and runtime are required');
    }

    if (businessLine === 'dragon2028') {
      throw new Error('Dragon2028 usa Visual FoxPro: no corresponde generar funciones lambda. Usa funciones, procedimientos o métodos nombrados.');
    }

    const lambdaRequest: LambdaGenerationRequest = {
      functionName,
      parameters,
      formula,
      businessLine,
      runtime,
      returnType,
      description
    };

    const generatedContent = await this.generateLambdaContent(lambdaRequest);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          generatedFiles: generatedContent,
          deploymentInstructions: this.getLambdaDeploymentInstructions(lambdaRequest),
          businessLineGuidelines: await this.getBusinessLineLambdaGuidelines(businessLine)
        }, null, 2)
      }]
    };
  }

  /**
   * Genera el contenido de la estructura de test
   */
  private async generateTestContent(request: TestGenerationRequest): Promise<GeneratedContent[]> {
    const contents: GeneratedContent[] = [];
    
    // Obtener plantilla base desde el repositorio de conocimiento
    const template = await this.getTestTemplate(request.technology, request.testType, request.businessLine);
    
    // Generar archivo principal de test
    const mainTestFile = this.generateMainTestFile(request, template);
    contents.push(mainTestFile);
    
    // Generar archivos de configuración si es necesario
    const configFiles = await this.generateTestConfigFiles(request);
    contents.push(...configFiles);
    
    return contents;
  }

  /**
   * Genera el contenido de la función lambda
   */
  private async generateLambdaContent(request: LambdaGenerationRequest): Promise<GeneratedContent[]> {
    const contents: GeneratedContent[] = [];
    
    // Obtener plantilla base desde el repositorio de conocimiento
    const template = await this.getLambdaTemplate(request.runtime, request.businessLine);
    
    // Generar función principal
    const mainFunction = this.generateMainLambdaFile(request, template);
    contents.push(mainFunction);
    
    // Generar archivos de configuración y despliegue
    const deploymentFiles = await this.generateLambdaDeploymentFiles(request);
    contents.push(...deploymentFiles);
    
    return contents;
  }

  /**
   * Obtiene plantilla de test desde el repositorio de conocimiento
   */
  private async getTestTemplate(technology: string, testType: string, businessLine: BusinessLine): Promise<string> {
    const searchQuery = `test template ${technology} ${testType}`;
    const results = await this.knowledgeSearch.search(businessLine, searchQuery, 'standards', 1);
    
    if (results.items.length > 0 && results.items[0].examples) {
      const example = results.items[0].examples.find(ex => ex.title.toLowerCase().includes('template'));
      if (example) {
        return example.code;
      }
    }
    
    // Plantilla por defecto si no se encuentra específica
    return this.getDefaultTestTemplate(technology, testType);
  }

  /**
   * Obtiene plantilla de lambda desde el repositorio de conocimiento
   */
  private async getLambdaTemplate(runtime: string, businessLine: BusinessLine): Promise<string> {
    const searchQuery = `lambda template ${runtime}`;
    const results = await this.knowledgeSearch.search(businessLine, searchQuery, 'patterns', 1);
    
    if (results.items.length > 0 && results.items[0].examples) {
      const example = results.items[0].examples.find(ex => ex.title.toLowerCase().includes('lambda'));
      if (example) {
        return example.code;
      }
    }
    
    // Plantilla por defecto si no se encuentra específica
    return this.getDefaultLambdaTemplate(runtime);
  }

  /**
   * Genera el archivo principal de test
   */
  private generateMainTestFile(request: TestGenerationRequest, template: string): GeneratedContent {
    let content = template;
    
    // Reemplazar placeholders en la plantilla
    content = content.replace(/\{\{TEST_NAME\}\}/g, request.testName);
    content = content.replace(/\{\{TEST_FILE_NAME\}\}/g, request.testFileName);
    content = content.replace(/\{\{BUSINESS_LINE\}\}/g, request.businessLine.toUpperCase());
    
    if (request.targetFile) {
      content = content.replace(/\{\{TARGET_FILE\}\}/g, request.targetFile);
    }
    
    const language = this.getLanguageFromTechnology(request.technology);
    const fileName = this.getTestFileName(request.testFileName, request.testType, language);
    
    return {
      fileName,
      content,
      language,
      dependencies: this.getTestDependencies(request),
      instructions: [`Generated ${request.testType} test for ${request.technology}`]
    };
  }

  /**
   * Genera el archivo principal de la función lambda
   */
  private generateMainLambdaFile(request: LambdaGenerationRequest, template: string): GeneratedContent {
    let content = template;
    
    // Reemplazar placeholders en la plantilla
    content = content.replace(/\{\{FUNCTION_NAME\}\}/g, request.functionName);
    content = content.replace(/\{\{BUSINESS_LINE\}\}/g, request.businessLine.toUpperCase());
    content = content.replace(/\{\{DESCRIPTION\}\}/g, request.description || 'Generated lambda function');
    content = content.replace(/\{\{FORMULA\}\}/g, request.formula);
    
    // Generar parámetros
    const parametersCode = this.generateParametersCode(request.parameters, request.runtime);
    content = content.replace(/\{\{PARAMETERS\}\}/g, parametersCode);
    
    // Generar validaciones
    const validationsCode = this.generateValidationsCode(request.parameters, request.runtime);
    content = content.replace(/\{\{VALIDATIONS\}\}/g, validationsCode);
    
    const language = this.getRuntimeLanguage(request.runtime);
    const fileName = this.getLambdaFileName(request.functionName, request.runtime);
    
    return {
      fileName,
      content,
      language,
      dependencies: this.getLambdaDependencies(request),
      instructions: [`Generated lambda function for ${request.runtime} runtime`]
    };
  }

  /**
   * Métodos auxiliares para obtener plantillas por defecto, generar nombres de archivos, etc.
   */
  private getDefaultTestTemplate(technology: string, testType: string): string {
    // Plantillas por defecto básicas
    const templates: Record<string, Record<string, string>> = {
      'javascript': {
        'unit': `// {{BUSINESS_LINE}} - {{TEST_NAME}} Unit Tests
const { {{FUNCTION_NAME}} } = require('{{TARGET_FILE}}');

describe('{{TEST_NAME}}', () => {
  test('should pass basic test', () => {
    // Arrange
    const expected = true;
    
    // Act
    const result = true;
    
    // Assert
    expect(result).toBe(expected);
  });
});`,
        'integration': `// {{BUSINESS_LINE}} - {{TEST_NAME}} Integration Tests
const request = require('supertest');
const app = require('{{TARGET_FILE}}');

describe('{{TEST_NAME}} Integration', () => {
  test('should handle integration scenario', async () => {
    const response = await request(app)
      .get('/api/test')
      .expect(200);
    
    expect(response.body).toBeDefined();
  });
});`,
        'e2e': `// {{BUSINESS_LINE}} - {{TEST_NAME}} E2E Tests
const { test, expect } = require('@playwright/test');

test.describe('{{TEST_NAME}} E2E', () => {
  test('should complete end-to-end flow', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/{{TEST_NAME}}/);
  });
});`
      },
      'python': {
        'unit': `# {{BUSINESS_LINE}} - {{TEST_NAME}} Unit Tests
import unittest
from {{TARGET_FILE}} import {{FUNCTION_NAME}}

class Test{{TEST_NAME}}(unittest.TestCase):
    def test_basic_functionality(self):
        """Test basic functionality"""
        # Arrange
        expected = True
        
        # Act
        result = True
        
        # Assert
        self.assertEqual(result, expected)

if __name__ == '__main__':
    unittest.main()`
      }
    };
    
    const lang = this.getLanguageFromTechnology(technology);
    return templates[lang]?.[testType] || templates['javascript'][testType];
  }

  private getDefaultLambdaTemplate(runtime: string): string {
    const templates: Record<string, string> = {
      'nodejs': `// {{BUSINESS_LINE}} Lambda Function: {{FUNCTION_NAME}}
// {{DESCRIPTION}}

exports.handler = async (event) => {
    try {
        // Extract parameters
        {{PARAMETERS}}
        
        // Validate inputs
        {{VALIDATIONS}}
        
        // Apply formula/logic
        const result = {{FORMULA}};
        
        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({
                success: true,
                result: result,
                timestamp: new Date().toISOString()
            })
        };
    } catch (error) {
        return {
            statusCode: 500,
            body: JSON.stringify({
                success: false,
                error: error.message,
                timestamp: new Date().toISOString()
            })
        };
    }
};`,
      'python': `# {{BUSINESS_LINE}} Lambda Function: {{FUNCTION_NAME}}
# {{DESCRIPTION}}

import json
import datetime

def lambda_handler(event, context):
    try:
        # Extract parameters
        {{PARAMETERS}}
        
        # Validate inputs
        {{VALIDATIONS}}
        
        # Apply formula/logic
        result = {{FORMULA}}
        
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'success': True,
                'result': result,
                'timestamp': datetime.datetime.now().isoformat()
            })
        }
    except Exception as e:
        return {
            'statusCode': 500,
            'body': json.dumps({
                'success': False,
                'error': str(e),
                'timestamp': datetime.datetime.now().isoformat()
            })
        }`
    };
    
    return templates[runtime] || templates['nodejs'];
  }

  // Métodos auxiliares adicionales
  private getLanguageFromTechnology(technology: string): string {
    const mapping: Record<string, string> = {
      'javascript': 'javascript',
      'typescript': 'typescript',
      'react': 'javascript',
      'node.js': 'javascript',
      'nodejs': 'javascript',
      'python': 'python',
      'java': 'java',
      'c#': 'csharp',
      'csharp': 'csharp'
    };
    return mapping[technology.toLowerCase()] || 'javascript';
  }

  private getRuntimeLanguage(runtime: string): string {
    const mapping: Record<string, string> = {
      'nodejs': 'javascript',
      'python': 'python',
      'java': 'java',
      'csharp': 'csharp'
    };
    return mapping[runtime] || 'javascript';
  }

  private getTestFileName(testFileName: string, testType: string, language: string): string {
    const extensions: Record<string, string> = {
      'javascript': '.test.js',
      'typescript': '.test.ts',
      'python': '_test.py',
      'java': 'Test.java'
    };
    
    const baseName = testFileName.replace(/\.(js|ts|py|java)$/, '');
    return `${baseName}.${testType}${extensions[language] || '.test.js'}`;
  }

  private getLambdaFileName(functionName: string, runtime: string): string {
    const extensions: Record<string, string> = {
      'nodejs': '.js',
      'python': '.py',
      'java': '.java',
      'csharp': '.cs'
    };
    
    return `${functionName}${extensions[runtime] || '.js'}`;
  }

  private generateParametersCode(parameters: any[], runtime: string): string {
    if (runtime === 'nodejs') {
      return parameters.map(p => `const ${p.name} = event.${p.name}${!p.required ? ` || ${JSON.stringify(p.defaultValue)}` : ''};`).join('\n        ');
    } else if (runtime === 'python') {
      return parameters.map(p => `${p.name} = event.get('${p.name}'${!p.required ? `, ${JSON.stringify(p.defaultValue)}` : ''})`).join('\n        ');
    }
    return '';
  }

  private generateValidationsCode(parameters: any[], runtime: string): string {
    const requiredParams = parameters.filter(p => p.required);
    if (requiredParams.length === 0) return '';
    
    if (runtime === 'nodejs') {
      const validations = requiredParams.map(p => 
        `if (${p.name} === undefined || ${p.name} === null) throw new Error('${p.name} is required');`
      );
      return validations.join('\n        ');
    } else if (runtime === 'python') {
      const validations = requiredParams.map(p => 
        `if ${p.name} is None: raise ValueError('${p.name} is required')`
      );
      return validations.join('\n        ');
    }
    return '';
  }

  private getTestDependencies(request: TestGenerationRequest): string[] {
    const deps: Record<string, Record<string, string[]>> = {
      'javascript': {
        'unit': ['jest'],
        'integration': ['supertest', 'jest'],
        'e2e': ['@playwright/test']
      },
      'python': {
        'unit': ['unittest'],
        'integration': ['pytest', 'requests'],
        'e2e': ['selenium']
      }
    };
    
    const lang = this.getLanguageFromTechnology(request.technology);
    return deps[lang]?.[request.testType] || [];
  }

  private getLambdaDependencies(request: LambdaGenerationRequest): string[] {
    const deps: Record<string, string[]> = {
      'nodejs': ['aws-lambda'],
      'python': ['boto3'],
      'java': ['aws-lambda-java-core'],
      'csharp': ['Amazon.Lambda.Core']
    };
    
    return deps[request.runtime] || [];
  }

  private async generateTestConfigFiles(_request: TestGenerationRequest): Promise<GeneratedContent[]> {
    // Generar archivos de configuración específicos para el tipo de test
    return [];
  }

  private async generateLambdaDeploymentFiles(_request: LambdaGenerationRequest): Promise<GeneratedContent[]> {
    // Generar template.yaml, serverless.yml, etc.
    return [];
  }

  private getTestInstructions(request: TestGenerationRequest): string[] {
    return [
      `1. Install dependencies: ${this.getTestDependencies(request).join(', ')}`,
      `2. Run tests: npm test (for JS) or pytest (for Python)`,
      `3. Follow ${request.businessLine.toUpperCase()} testing guidelines`,
      `4. Ensure ${request.testType} test coverage meets standards`
    ];
  }

  private getLambdaDeploymentInstructions(request: LambdaGenerationRequest): string[] {
    return [
      `1. Install dependencies: ${this.getLambdaDependencies(request).join(', ')}`,
      `2. Test locally before deployment`,
      `3. Deploy using AWS CLI, SAM, or Serverless Framework`,
      `4. Follow ${request.businessLine.toUpperCase()} lambda deployment guidelines`,
      `5. Set up monitoring and logging`
    ];
  }

  private async getBusinessLineTestGuidelines(businessLine: BusinessLine): Promise<string[]> {
    const guidelines = await this.knowledgeSearch.search(businessLine, 'testing guidelines', 'best-practices', 5);
    if (guidelines.items.length > 0) {
      return guidelines.items.map(item => item.description);
    }

    if (businessLine === 'dragon2028' || businessLine === 'organic') {
      return [
        'Ubica el test en el proyecto y carpeta correctos sin tocar código generado.',
        'Mantén nomenclatura coherente y separa Arrange, Act y Assert con la mínima preparación necesaria.',
        'Si el caso cruza herencia, valida la especialización y el llamado a dodefault() cuando corresponda.'
      ];
    }

    return ['Aplica la guía específica de testing documentada para la línea solicitada.'];
  }

  private async getBusinessLineLambdaGuidelines(businessLine: BusinessLine): Promise<string[]> {
    if (businessLine === 'dragon2028') {
      return ['Dragon2028 no usa lambdas nativamente en Visual FoxPro; reemplazar por funciones, procedimientos o métodos nombrados.'];
    }

    const guidelines = await this.knowledgeSearch.search(businessLine, 'lambda serverless guidelines', 'best-practices', 5);
    return guidelines.items.map(item => item.description);
  }

  /**
   * Crea un nuevo grupo de test FoxPro
   */
  private async createFoxProTestGroup(args: any): Promise<ToolResponse> {
    const { testGroupName, testDirectory, businessLine, description } = args;
    
    if (!testGroupName || !testDirectory || !businessLine) {
      throw new Error('testGroupName, testDirectory, and businessLine are required');
    }

    const request: FoxProTestGroupRequest = {
      testGroupName,
      testDirectory,
      businessLine,
      description
    };

    const generatedContent = await this.generateFoxProTestGroup(request);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          generatedFiles: generatedContent,
          instructions: this.getFoxProTestInstructions(request),
          businessLineGuidelines: await this.getBusinessLineFoxProGuidelines(businessLine)
        }, null, 2)
      }]
    };
  }

  /**
   * Agrega un método de test a un archivo FoxPro existente
   */
  private async addFoxProTestMethod(args: any): Promise<ToolResponse> {
    const { testFileName, methodName, testDirectory, businessLine, description } = args;
    
    if (!testFileName || !methodName || !testDirectory || !businessLine) {
      throw new Error('testFileName, methodName, testDirectory, and businessLine are required');
    }

    const request: FoxProTestMethodRequest = {
      testFileName,
      methodName,
      testDirectory,
      businessLine,
      description
    };

    const generatedContent = await this.generateFoxProTestMethod(request);
    
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          generatedContent: generatedContent,
          instructions: this.getFoxProMethodInstructions(request),
          businessLineGuidelines: await this.getBusinessLineFoxProGuidelines(businessLine)
        }, null, 2)
      }]
    };
  }

  /**
   * Genera el contenido del grupo de test FoxPro
   */
  private async generateFoxProTestGroup(request: FoxProTestGroupRequest): Promise<GeneratedContent[]> {
    const contents: GeneratedContent[] = [];
    
    // Crear contenido del archivo .prg principal
    const testFileContent = this.generateFoxProTestFileContent(request);
    contents.push(testFileContent);
    
    // Generar instrucciones para crear la estructura de directorios
    const directoryInstructions = this.generateDirectoryStructure(request);
    contents.push(directoryInstructions);
    
    return contents;
  }

  /**
   * Genera el método de test FoxPro
   */
  private async generateFoxProTestMethod(request: FoxProTestMethodRequest): Promise<GeneratedContent> {
    const methodContent = this.generateFoxProMethodContent(request);
    return methodContent;
  }

  /**
   * Genera el contenido del archivo .prg principal
   */
  private generateFoxProTestFileContent(request: FoxProTestGroupRequest): GeneratedContent {
    const { testGroupName, businessLine, description } = request;
    
    const content = `**********************************************************************
* ${businessLine.toUpperCase()} Test Group: ${testGroupName}
* ${description || 'Test group for ' + testGroupName}
* Generated by MCP knowledge server
**********************************************************************

Define Class ${testGroupName} as FxuTestCase OF FxuTestCase.prg

	#IF .f.
	Local this as ${testGroupName} of ${testGroupName}.prg
	#ENDIF
	
  loSistemaPrueba = .Null.
	
	*---------------------------------
  Function Setup() as Void
  NOTE Configura el entorno minimo de prueba para ${businessLine.toUpperCase()} ;
    sin modificar archivos generados ni asumir caracteristicas externas al framework
		${this.getFoxProSetupByBusinessLine(businessLine)}
	EndFunc
	
	*---------------------------------
  Function TearDown() as Void
  NOTE Libera el entorno de prueba y restablece el estado usado por el caso ;
    sin dejar dependencias residuales para otras pruebas
		${this.getFoxProTearDownByBusinessLine(businessLine)}
  EndFunc	

EndDefine
`;

    return {
      fileName: `${testGroupName}.prg`,
      content,
      language: 'foxpro',
      instructions: [
        `1. Create test/ directory in ${request.testDirectory}`,
        `2. Save file as test/${testGroupName}.prg`,
        `3. Ensure FxuTestCase.prg is accessible`,
        `4. Follow ${businessLine.toUpperCase()} testing standards`
      ]
    };
  }

  /**
   * Genera el contenido del método de test
   */
  private generateFoxProMethodContent(request: FoxProTestMethodRequest): GeneratedContent {
    const { methodName, businessLine, description } = request;
    
    const content = `
	*-----------------------------------------------------------------------------------------
	* ${description || methodName}
	* ${businessLine.toUpperCase()} Test Method
  Function ${methodName}() as Void
  NOTE Ejecuta un caso de prueba alineado con ${businessLine.toUpperCase()} ;
    sobre una unidad acotada y verificable
		
		* Arrange (Preparar)
		* ${this.getFoxProArrangeComment(businessLine)}
		
		* Act (Actuar)
		* ${this.getFoxProActComment(businessLine)}
		
		* Assert (Afirmar)
		* ${this.getFoxProAssertComment(businessLine)}
		
  EndFunc
`;

    return {
      fileName: request.testFileName,
      content,
      language: 'foxpro',
      instructions: [
        `1. Add this method to ${request.testFileName}`,
        `2. Insert before the final "enddefine"`,
        `3. Implement the Arrange, Act, Assert sections`,
        `4. Follow ${businessLine.toUpperCase()} testing patterns`
      ]
    };
  }

  /**
   * Genera las instrucciones de estructura de directorios
   */
  private generateDirectoryStructure(request: FoxProTestGroupRequest): GeneratedContent {
    const content = `# Directory Structure Instructions

## Create the following structure:

\`\`\`
${request.testDirectory}/
└── test/
    └── ${request.testGroupName}.prg
\`\`\`

## Commands to create structure:
- Windows: \`mkdir "${request.testDirectory}\\test"\`
- Linux/Mac: \`mkdir -p "${request.testDirectory}/test"\`

## Business Line: ${request.businessLine.toUpperCase()}
${request.businessLine === 'dragon2028'
  ? '- Focus on Organic.BusinessLogic, tests aislados y reglas de herencia del framework'
  : request.businessLine === 'organic'
    ? '- Focus on the monolithic Organic structure without touching generated code'
    : '- Focus on the documented testing conventions for the selected line'
}
`;

    return {
      fileName: 'directory-structure.md',
      content,
      language: 'markdown',
      instructions: ['Follow the directory structure instructions']
    };
  }

  /**
   * Obtiene configuración de Setup específica por línea de negocio
   */
  private getFoxProSetupByBusinessLine(businessLine: BusinessLine): string {
    if (businessLine === 'dragon2028' || businessLine === 'organic') {
      return `		Dodefault()
		This.loSistemaPrueba = CreateObject( 'Empty' )
		* Mantener el setup chico y sin tocar din_`;
    }

    if (businessLine === 'lince') {
      return `goParametros.Lince.Performance.OptimizacionConsultas = 1
		goParametros.Lince.Cache.HabilitarCacheRapido = .T.
		goParametros.Lince.Velocidad.ModoAltaVelocidad = .T.
		* LINCE: Configuración de alta performance`;
    }

    return `		Dodefault()`;
  }

  /**
   * Obtiene configuración de TearDown específica por línea de negocio
   */
  private getFoxProTearDownByBusinessLine(businessLine: BusinessLine): string {
    if (businessLine === 'dragon2028' || businessLine === 'organic') {
      return `		This.loSistemaPrueba = .Null.
		Dodefault()`;
    }

    if (businessLine === 'lince') {
      return `* LINCE: Limpieza rápida y eficiente
		* Optimizar liberación de recursos
		* Mantener alta velocidad en cleanup`;
    }

    return `		Dodefault()`;
  }

  /**
   * Obtiene comentarios de Arrange específicos por línea de negocio
   */
  private getFoxProArrangeComment(businessLine: BusinessLine): string {
    if (businessLine === 'dragon2028') {
      return 'Preparar la entidad, servicio o controlador en la capa correcta y sin tocar codigo generado';
    }

    if (businessLine === 'organic') {
      return 'Preparar datos de prueba sobre el subproyecto correcto del monolito y sin modificar din_';
    }

    if (businessLine === 'lince') {
      return 'Preparar datos de prueba optimizando para velocidad';
    }

    return 'Preparar datos de prueba mínimos y explícitos';
  }

  /**
   * Obtiene comentarios de Act específicos por línea de negocio
   */
  private getFoxProActComment(businessLine: BusinessLine): string {
    if (businessLine === 'dragon2028') {
      return 'Ejecutar la unidad bajo prueba respetando herencia, dodefault() y restricciones del lenguaje';
    }

    if (businessLine === 'organic') {
      return 'Ejecutar la funcionalidad sobre la especialización correcta del framework';
    }

    if (businessLine === 'lince') {
      return 'Ejecutar la funcionalidad con máximo rendimiento';
    }

    return 'Ejecutar la funcionalidad bajo prueba';
  }

  /**
   * Obtiene comentarios de Assert específicos por línea de negocio
   */
  private getFoxProAssertComment(businessLine: BusinessLine): string {
    if (businessLine === 'dragon2028') {
      return 'Validar el comportamiento observable, la capa afectada y que la especialización quede cubierta';
    }

    if (businessLine === 'organic') {
      return 'Validar que la regla quede aplicada en la clase o subproyecto correctos';
    }

    if (businessLine === 'lince') {
      return 'Validar resultados con verificaciones rápidas y precisas';
    }

    return 'Validar el resultado esperado';
  }

  /**
   * Obtiene instrucciones específicas para tests FoxPro
   */
  private getFoxProTestInstructions(request: FoxProTestGroupRequest): string[] {
    const baseInstructions = [
      '1. Create test/ directory in the specified location',
      '2. Save the generated .prg file in the test/ directory',
      '3. Ensure FxuTestCase.prg is accessible in the project',
      '4. Run tests using FoxUnit framework',
      '5. Follow coding standards for ' + request.businessLine.toUpperCase()
    ];

    if (request.businessLine === 'dragon2028') {
      baseInstructions.push('6. Ubica los tests en la solución correcta y verifica referencias a Organic.BusinessLogic.');
      baseInstructions.push('7. No uses generados/din_*.prg como punto de edición; prueba sobre especializaciones y hooks.');
    } else if (request.businessLine === 'organic') {
      baseInstructions.push('6. Ubica los tests según el subproyecto del monolito al que pertenece la regla.');
      baseInstructions.push('7. No modifiques código generado para adaptar el caso de prueba.');
    } else {
      baseInstructions.push('6. Implement high-performance testing practices');
      baseInstructions.push('7. Optimize execution speed in tests');
    }

    return baseInstructions;
  }

  /**
   * Obtiene instrucciones específicas para métodos FoxPro
   */
  private getFoxProMethodInstructions(request: FoxProTestMethodRequest): string[] {
    return [
      '1. Open the target .prg file in your FoxPro editor',
      '2. Locate the position before the final "enddefine"',
      '3. Insert the generated method code',
      '4. Implement the Arrange, Act, Assert sections',
      '5. Follow AAA pattern for ' + request.businessLine.toUpperCase(),
      '6. Test the method before committing changes'
    ];
  }

  /**
   * Obtiene guías específicas de FoxPro por línea de negocio
   */
  private async getBusinessLineFoxProGuidelines(businessLine: BusinessLine): Promise<string[]> {
    const guidelines = await this.knowledgeSearch.search(businessLine, 'foxpro testing guidelines', 'best-practices', 5);
    
    // Si no hay guías específicas, proporcionar guías por defecto
    if (guidelines.items.length === 0) {
      if (businessLine === 'dragon2028') {
        return [
          'Use nombres de test descriptivos y respetando ASCII.',
          'Ubica la regla bajo prueba en Organic.BusinessLogic de la solución o solución hermana correcta.',
          'No modifiques archivos .prg con prefijo din_ dentro de generados u Organic.Generated.',
          'Evita dependencias implícitas del workspace; prepara el estado mínimo necesario.',
          'Si la regla depende de herencia, cubre la cadena base y la especialización.'
        ];
      }

      if (businessLine === 'organic') {
        return [
          'Use descriptive test method names with zTestU_ prefix',
          'Ubica el test en el subproyecto del monolito que contiene la regla.',
          'No modifiques código generado como parte del test.',
          'Focus on maintainable and clear test code',
          'Usa dodefault() cuando el comportamiento heredado forme parte del caso.',
          'Ensure comprehensive but efficient test coverage'
        ];
      } else {
        return [
          'Use descriptive test method names with zTestU_ prefix',
          'Optimize test execution for maximum speed',
          'Implement performance benchmarks in tests',
          'Focus on rapid feedback and agile development',
          'Ensure tests run efficiently in CI/CD pipelines'
        ];
      }
    }
    
    return guidelines.items.map(item => item.description);
  }

  private buildDragonWorkspaceRecommendations(analysis: { projects: Array<{ kind: string }>; siblingSolutions: Array<{ name: string; exists: boolean }>; }): string[] {
    const recommendations: string[] = [];
    const hasBusinessLogic = analysis.projects.some((project) => project.kind === 'business-logic');
    const missingSiblings = analysis.siblingSolutions.filter((solution) => !solution.exists);

    if (hasBusinessLogic) {
      recommendations.push('Tomar Organic.BusinessLogic como punto de entrada para navegar reglas de negocio de la solución actual.');
    }

    if (missingSiblings.length > 0) {
      recommendations.push(`Faltan soluciones hermanas esperadas en disco: ${missingSiblings.map((solution) => solution.name).join(', ')}.`);
    }

    recommendations.push('Distinguir siempre entre BusinessLogic editable, Hooks extensibles y generados/din_*.prg no editables.');

    return recommendations;
  }
}
