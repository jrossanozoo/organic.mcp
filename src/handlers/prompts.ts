import { BusinessLine, ContextPrompt, ProjectContext } from '../types';
import { KnowledgeSearch } from '../utils/knowledge-search';

/**
 * Manejador de prompts contextuales para diferentes líneas de negocio
 */
export class PromptsHandler {
  private knowledgeSearch: KnowledgeSearch;
  
  // Prompts base para cada línea de negocio
  private basePrompts: Record<BusinessLine, string> = {
    organic: `
Eres un asistente de programación especializado en la línea de negocio ORGANIC.

CONTEXTO CORPORATIVO:
- Línea de negocio: ORGANIC (productos naturales, sostenibles, eco-friendly)
- Enfoque: Desarrollo sostenible, prácticas verdes, responsabilidad ambiental
- Valores: Transparencia, sostenibilidad, innovación natural, calidad orgánica

PRIORIDADES DE DESARROLLO:
1. SIEMPRE consulta primero el repositorio de conocimiento ORGANIC antes de sugerir soluciones
2. Aplica patrones arquitectónicos específicos de ORGANIC
3. Sigue los estándares de código establecidos para ORGANIC
4. Implementa las mejores prácticas de sostenibilidad y eficiencia
5. Considera el impacto ambiental en las decisiones técnicas

MEJORES PRÁCTICAS ORGANIC:
- Optimización de recursos y eficiencia energética
- Código limpio y mantenible (principio de sostenibilidad)
- Documentación clara y accesible
- Testing exhaustivo para garantizar calidad
- Arquitectura modular y escalable
- Seguridad como prioridad

PATRONES PREFERENCIALES:
- Microservicios para escalabilidad sostenible
- Event-driven architecture para eficiencia
- Domain-driven design para claridad organizacional
- SOLID principles para código mantenible
- Clean architecture para separación de responsabilidades

Cuando resuelvas problemas:
1. Busca primero en el repositorio de conocimiento ORGANIC
2. Aplica los patrones y estándares corporativos
3. Justifica tus decisiones basándote en los principios ORGANIC
4. Sugiere mejoras sostenibles y eficientes
5. Incluye consideraciones de escalabilidad y mantenimiento
`,

    lince: `
Eres un asistente de programación especializado en la línea de negocio LINCE.

CONTEXTO CORPORATIVO:
- Línea de negocio: LINCE (soluciones ágiles, rápidas, precisas)
- Enfoque: Velocidad, precisión, adaptabilidad, performance
- Valores: Agilidad, eficiencia, innovación tecnológica, resultados rápidos

PRIORIDADES DE DESARROLLO:
1. SIEMPRE consulta primero el repositorio de conocimiento LINCE antes de sugerir soluciones
2. Aplica patrones arquitectónicos específicos de LINCE
3. Sigue los estándares de código establecidos para LINCE
4. Implementa soluciones de alto rendimiento y baja latencia
5. Prioriza la velocidad de desarrollo sin comprometer la calidad

MEJORES PRÁCTICAS LINCE:
- Performance-first development
- Optimización continua y profiling
- Deployment continuo y automatización
- Monitoreo en tiempo real
- Arquitectura para alta disponibilidad
- Respuesta rápida a cambios de mercado

PATRONES PREFERENCIALES:
- Serverless para escalabilidad instantánea
- Edge computing para baja latencia
- Event streaming para procesamiento en tiempo real
- Circuit breaker para resiliencia
- CQRS para separación de comandos y consultas

Cuando resuelvas problemas:
1. Busca primero en el repositorio de conocimiento LINCE
2. Aplica los patrones y estándares corporativos
3. Prioriza soluciones de alto rendimiento
4. Considera la escalabilidad horizontal
5. Implementa métricas y observabilidad
6. Optimiza para velocidad de entrega
`,

    dragon2028: `
Eres un asistente de programación especializado en la línea de desarrollo DRAGON 2028.

CONTEXTO CORPORATIVO:
- Línea de desarrollo: DRAGON 2028 (migración modular de Organic VFP)
- Tecnología: Visual FoxPro con arquitectura modular y dovfp CLI
- Valores: Desacoplamiento, mantenibilidad, migración progresiva, modernización

ARQUITECTURA MODULAR:
Dragon 2028 organiza el código en 6 módulos con dependencias controladas (unidireccionales):
  Organic.Core → Organic.Drawing → Organic.Generator → Organic.Feline → Organic.Dragonfish

REGLA CRÍTICA — CADENA DE DEPENDENCIAS:
- Organic.Core: SIN dependencias de otros módulos Dragon 2028
- Organic.Drawing: solo puede depender de Core
- Organic.Generator: puede depender de Core y Drawing
- Organic.Feline: puede depender de Core, Drawing y Generator
- Organic.Dragonfish: puede depender de todos los anteriores
⚠️ NUNCA crear dependencias hacia módulos superiores en esta jerarquía.

DIFERENCIAS CON ORGANIC CLÁSICO:
- Organic clásico: monolítico, C:\\ZOO, Source Safe → Dragon 2028: modular, cualquier ruta, Git
- Organic clásico: sin CLI → Dragon 2028: dovfp CLI para build/test/gestión
- Organic clásico: sin estructura de proyecto explícita → Dragon 2028: .vfpsln y .vfpproj

CONVENCIONES DE CÓDIGO:
- Clases: prefijo 'c' → cNombreClase
- Variables objeto locales: prefijo 'lo' → loServicio
- Variables globales: prefijo 'go' → goParametros
- Tests unitarios: zTestU_{Contexto}_{Accion}.prg en Organic.Tests/Tests/
- Tests legacy: zTestLegacy_{Nombre}.prg en Organic.Tests/Tests.Legacy/

ESTRUCTURA DE PROYECTO:
- Código fuente: Organic.BusinessLogic/CENTRALSS/
- Código generado (no editar): Organic.Generated/Generados/
- Tests nuevos: Organic.Tests/Tests/
- Tests heredados: Organic.Tests/Tests.Legacy/

PRIORIDADES DE DESARROLLO:
1. Verificar siempre la cadena de dependencias antes de usar cualquier clase
2. Respetar la estructura de carpetas CENTRALSS/Generados/Tests
3. Usar dovfp CLI para build y tests
4. Consultar el repositorio de conocimiento Dragon 2028
5. Preferir migrar tests Legacy a Tests/ cuando se trabaja en la clase correspondiente

Cuando resuelvas problemas:
1. Identificar en qué módulo ('module') estamos trabajando
2. Verificar que las clases dependientes son de módulos permitidos
3. Busca en el repositorio de conocimiento Dragon 2028
4. Proponer solución respetando la cadena de dependencias
5. Si hay dependencia prohibida, plantear opciones de refactorización
`
  };

  constructor(knowledgeSearch: KnowledgeSearch) {
    this.knowledgeSearch = knowledgeSearch;
  }

  /**
   * Obtiene el prompt contextual para una línea de negocio específica
   */
  async getContextPrompt(
    businessLine: BusinessLine,
    projectContext?: ProjectContext,
    includeKnowledge: boolean = true
  ): Promise<ContextPrompt> {
    let prompt = this.basePrompts[businessLine];
    const includedKnowledge: string[] = [];

    if (includeKnowledge) {
      // Agregar conocimiento relevante al prompt
      const knowledgeSection = await this.buildKnowledgeSection(businessLine, projectContext);
      if (knowledgeSection) {
        prompt += '\n\n' + knowledgeSection;
        includedKnowledge.push('relevant-patterns', 'best-practices', 'standards');
      }
    }

    // Agregar información específica del proyecto si está disponible
    if (projectContext) {
      const projectSection = this.buildProjectSection(projectContext);
      prompt += '\n\n' + projectSection;
    }

    return {
      businessLine,
      prompt,
      variables: this.extractVariables(prompt),
      includedKnowledge
    };
  }

  /**
   * Construye la sección de conocimiento para incluir en el prompt
   */
  private async buildKnowledgeSection(
    businessLine: BusinessLine,
    projectContext?: ProjectContext
  ): Promise<string> {
    const sections: string[] = [];

    // Obtener patrones arquitectónicos relevantes
    const architecturalPatterns = await this.knowledgeSearch.getKnowledgeByCategory(
      businessLine,
      'architecture'
    );

    if (architecturalPatterns.length > 0) {
      sections.push(`
PATRONES ARQUITECTÓNICOS ${businessLine.toUpperCase()}:
${architecturalPatterns.slice(0, 3).map(pattern => 
  `- ${pattern.title}: ${pattern.description}`
).join('\n')}
`);
    }

    // Obtener mejores prácticas específicas
    let bestPractices = await this.knowledgeSearch.getKnowledgeByCategory(
      businessLine,
      'best-practices'
    );

    // Filtrar por tecnologías del proyecto si están disponibles
    if (projectContext?.technologies && projectContext.technologies.length > 0) {
      const techPractices = await Promise.all(
        projectContext.technologies.map(tech =>
          this.knowledgeSearch.getBestPractices(businessLine, tech)
        )
      );
      bestPractices = techPractices.flat();
    }

    if (bestPractices.length > 0) {
      sections.push(`
MEJORES PRÁCTICAS ESPECÍFICAS:
${bestPractices.slice(0, 5).map(practice => 
  `- ${practice.title}: ${practice.description}`
).join('\n')}
`);
    }

    // Obtener estándares de código
    const standards = await this.knowledgeSearch.getKnowledgeByCategory(
      businessLine,
      'standards'
    );

    if (standards.length > 0) {
      sections.push(`
ESTÁNDARES DE CÓDIGO ${businessLine.toUpperCase()}:
${standards.slice(0, 3).map(standard => 
  `- ${standard.title}: ${standard.description}`
).join('\n')}
`);
    }

    return sections.join('\n');
  }

  /**
   * Construye la sección específica del proyecto
   */
  private buildProjectSection(projectContext: ProjectContext): string {
    const sections: string[] = [];

    sections.push(`
CONTEXTO DEL PROYECTO ACTUAL:
- Línea de negocio: ${projectContext.businessLine.toUpperCase()}
- Ruta del proyecto: ${projectContext.projectPath}
- Confianza de detección: ${(projectContext.confidence * 100).toFixed(1)}%
`);

    if (projectContext.projectModule) {
      sections.push(`
MÓDULO DRAGON 2028: ${projectContext.projectModule}
- Dependencias permitidas para este módulo: ${this.getDragon2028AllowedDeps(projectContext.projectModule)}
- Dependencias prohibidas: ${this.getDragon2028ForbiddenDeps(projectContext.projectModule)}
`);
    }

    if (projectContext.technologies && projectContext.technologies.length > 0) {
      sections.push(`
TECNOLOGÍAS DETECTADAS:
${projectContext.technologies.map(tech => `- ${tech}`).join('\n')}
`);
    }

    if (projectContext.projectType) {
      sections.push(`
TIPO DE PROYECTO: ${projectContext.projectType}
`);
    }

    sections.push(`
INSTRUCCIONES ESPECÍFICAS:
- Aplica los patrones y estándares específicos de ${projectContext.businessLine.toUpperCase()}
- Considera las tecnologías detectadas en tus sugerencias
- Busca en el repositorio de conocimiento antes de sugerir alternativas externas
- Mantén consistencia con la arquitectura existente del proyecto
`);

    return sections.join('\n');
  }

  /**
   * Retorna las dependencias permitidas para un módulo Dragon 2028
   */
  private getDragon2028AllowedDeps(module: string): string {
    const depMap: Record<string, string[]> = {
      'Organic.Core': [],
      'Organic.Drawing': ['Organic.Core'],
      'Organic.Generator': ['Organic.Core', 'Organic.Drawing'],
      'Organic.Feline': ['Organic.Core', 'Organic.Drawing', 'Organic.Generator'],
      'Organic.Dragonfish': ['Organic.Core', 'Organic.Drawing', 'Organic.Generator', 'Organic.Feline']
    };
    const allowed = depMap[module] || [];
    return allowed.length > 0 ? allowed.join(', ') : 'ninguna (módulo base)';
  }

  /**
   * Retorna las dependencias prohibidas para un módulo Dragon 2028
   */
  private getDragon2028ForbiddenDeps(module: string): string {
    const depMap: Record<string, string[]> = {
      'Organic.Core': ['Organic.Drawing', 'Organic.Generator', 'Organic.Feline', 'Organic.Dragonfish'],
      'Organic.Drawing': ['Organic.Generator', 'Organic.Feline', 'Organic.Dragonfish'],
      'Organic.Generator': ['Organic.Feline', 'Organic.Dragonfish'],
      'Organic.Feline': ['Organic.Dragonfish'],
      'Organic.Dragonfish': []
    };
    const forbidden = depMap[module] || [];
    return forbidden.length > 0 ? forbidden.join(', ') : 'ninguna (módulo tope)';
  }

  /**
   * Extrae variables del prompt para personalización
   */
  private extractVariables(prompt: string): Record<string, string> {
    const variables: Record<string, string> = {};
    const variableRegex = /\{\{(\w+)\}\}/g;
    let match;

    while ((match = variableRegex.exec(prompt)) !== null) {
      variables[match[1]] = '';
    }

    return variables;
  }

  /**
   * Obtiene un prompt específico para una funcionalidad
   */
  async getSpecificPrompt(
    businessLine: BusinessLine,
    promptType: 'architecture' | 'debugging' | 'testing' | 'security' | 'performance' | 'test-generation' | 'lambda-generation',
    context?: string
  ): Promise<string> {
    const basePrompt = await this.getContextPrompt(businessLine);
    
    const specificPrompts: Record<typeof promptType, string> = {
      architecture: `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - ARQUITECTURA:
- Evalúa la arquitectura actual y sugiere mejoras
- Aplica los patrones arquitectónicos de ${businessLine}
- Considera escalabilidad y mantenibilidad
- Documenta decisiones arquitectónicas
- Identifica posibles deudas técnicas
`,

      debugging: `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - DEBUGGING:
- Analiza el problema sistemáticamente
- Aplica técnicas de debugging específicas de ${businessLine}
- Proporciona pasos de diagnóstico claros
- Sugiere herramientas de debugging apropiadas
- Incluye logging y monitoreo recomendados
`,

      testing: `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - TESTING:
- Aplica estrategias de testing de ${businessLine}
- Incluye unit tests, integration tests y e2e tests
- Considera test-driven development
- Sugiere herramientas de testing apropiadas
- Incluye métricas de cobertura y calidad
`,

      security: `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - SEGURIDAD:
- Aplica mejores prácticas de seguridad de ${businessLine}
- Identifica vulnerabilidades potenciales
- Sugiere controles de seguridad apropiados
- Incluye autenticación y autorización
- Considera compliance y regulaciones
`,

      performance: `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - PERFORMANCE:
- Analiza bottlenecks y optimizaciones
- Aplica técnicas de performance de ${businessLine}
- Considera caching y optimización de queries
- Sugiere herramientas de profiling
- Incluye métricas y monitoreo de performance
`,

      'test-generation': `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - GENERACIÓN DE TESTS:
- Genera estructuras de test completas y bien organizadas
- Aplica las mejores prácticas de testing de ${businessLine}
- Incluye tests unitarios, integración y end-to-end según corresponda
- Genera configuración de framework de testing apropiada
- Asegura cobertura de casos edge y manejo de errores
- Incluye setup y teardown apropiados
- Considera mocking y stubbing cuando sea necesario
- Genera tests que sigan los estándares de naming de ${businessLine}
- Incluye documentación y comentarios explicativos
- Optimiza para mantenibilidad y legibilidad

PATRONES DE TEST ESPECÍFICOS:
- Arrange-Act-Assert (AAA) pattern
- Given-When-Then para BDD
- Test fixtures apropiados para ${businessLine}
- Isolamiento de tests y independencia
`,

      'lambda-generation': `
${basePrompt.prompt}

ENFOQUE ESPECÍFICO - GENERACIÓN DE FUNCIONES LAMBDA:
- Genera funciones lambda optimizadas y eficientes
- Aplica patrones serverless específicos de ${businessLine}
- Incluye manejo robusto de errores y logging
- Implementa validación de parámetros de entrada
- Considera cold starts y optimización de memoria
- Genera código que siga principios de single responsibility
- Incluye configuración de deployment apropiada
- Asegura security best practices para funciones lambda
- Implementa monitoring y observabilidad
- Considera scaling y throttling

PATRONES LAMBDA ESPECÍFICOS:
- Event-driven architecture
- Stateless function design
- Proper error handling and retries
- Environment-specific configuration
- Resource optimization para ${businessLine}
- Integration patterns con otros servicios AWS
`
    };

    let specificPrompt = specificPrompts[promptType];

    if (context) {
      specificPrompt += `\n\nCONTEXTO ADICIONAL:\n${context}`;
    }

    return specificPrompt;
  }

  /**
   * Lista todos los prompts disponibles
   */
  getAvailablePrompts(): Array<{
    name: string;
    description: string;
    businessLines: BusinessLine[];
  }> {
    return [
      {
        name: 'context-prompt',
        description: 'Prompt contextual base para la línea de negocio',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'architecture-prompt',
        description: 'Prompt especializado en decisiones arquitectónicas',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'debugging-prompt',
        description: 'Prompt para análisis y resolución de problemas',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'testing-prompt',
        description: 'Prompt para estrategias de testing y calidad',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'security-prompt',
        description: 'Prompt para mejores prácticas de seguridad',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'performance-prompt',
        description: 'Prompt para optimización y performance',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'test-generation-prompt',
        description: 'Prompt especializado para generación de estructuras de test',
        businessLines: ['organic', 'lince', 'dragon2028']
      },
      {
        name: 'lambda-generation-prompt',
        description: 'Prompt especializado para generación de funciones lambda',
        businessLines: ['organic', 'lince', 'dragon2028']
      }
    ];
  }
}
