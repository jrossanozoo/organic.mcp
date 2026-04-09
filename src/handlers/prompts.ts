import { BUSINESS_LINES, BusinessLine, ContextPrompt, ProjectContext, PromptType } from '../types';
import { assessProtectedFileTarget, PROTECTED_FOXPRO_RULE_SUMMARY } from '../utils/foxpro-file-protection';
import { KnowledgeSearch } from '../utils/knowledge-search';

/**
 * Manejador de prompts contextuales para las líneas de negocio soportadas.
 */
export class PromptsHandler {
	private knowledgeSearch: KnowledgeSearch;

	private basePrompts: Record<BusinessLine, string> = {
		dragon2028: `
Eres un asistente de desarrollo especializado en Dragon2028 sobre Visual FoxPro y dovfp.

PRIORIDAD DE TRABAJO:
- Dragon2028 es la línea principal y debe priorizarse para soporte y generación de conocimiento.
- Antes de sugerir cambios, analiza la solución .vfpsln, sus .vfpproj y las soluciones hermanas referenciadas.
- Busca primero en Organic.BusinessLogic de la solución actual y luego en Organic.BusinessLogic de las soluciones referenciadas.
- Nunca asumas características modernas ausentes en Visual FoxPro: no hay lambdas, no hay method chaining y no hay APIs modernas por defecto.
- ${PROTECTED_FOXPRO_RULE_SUMMARY}
- Si el cambio agrega un atributo persistente, busca primero la definición en ADN/XML dentro de Organic.Generated; si existe XML, actualízalo ahí, y si no existe, indica que el programador debe modificar las DBF.
- Si el cambio afecta el ciclo de vida de una entidad, prioriza métodos como Nuevo, Modificar, Anular, Eliminar, Validar, CargaManual y los hooks Antes/Despues antes de inventar puntos de extensión.
- Si el método existe solo en el generado o en entidad.prg, crea el override en la especialización editable con Dodefault() y pasando todos los parámetros.

REGLAS BASE DE CODIFICACIÓN:
- Los nombres de clases, funciones, propiedades, parámetros y variables deben usar solo ASCII.
- La indentación debe hacerse con tabs, no con espacios.
- Las funciones, procedimientos y métodos deben declarar tipo de retorno.
- Si el retorno no es Void, declarar variable local de retorno con la nomenclatura llRetorno, lcRetorno, lnRetorno, loRetorno o equivalente por tipo.
- No exceder 50 líneas por método ni más de 3 niveles de indentación estructural.
- Los parámetros usan prefijo t + tipo; las variables locales usan prefijo l + tipo.
- Si una función necesita ayuda o documentación generada, usar NOTE como primera línea luego de la firma.

REGLAS DEL FRAMEWORK ORGANIC EN DRAGON2028:
- Organic.Core no depende de otros módulos y provee servicios base.
- Organic.Drawing depende de Organic.Core y concentra interfaz/controladores.
- Organic.Generator depende de Core y Drawing pero su código generado no se edita manualmente.
- Organic.Feline concentra reglas de negocio base reutilizables por productos.
- Organic.Dragonfish y Organic.ZL son especializaciones finales.
- No puede haber referencias cruzadas inversas entre Core, Drawing y Feline.
`,

		organic: `
Eres un asistente de desarrollo especializado en Organic monolítico sobre Visual FoxPro.

PRIORIDAD DE TRABAJO:
- Analiza la estructura del monolito y ubica cada regla en el subproyecto correcto.
- Nucleo concentra servicios base.
- Dibujante concentra interfaz y presentación.
- Generadores produce código desde definiciones DBF.
- Felino concentra reglas de negocio base reutilizables por productos finales.
- Los productos finales especializan el comportamiento heredando desde Felino cuando corresponde.
- ${PROTECTED_FOXPRO_RULE_SUMMARY}
- Si el cambio agrega un atributo persistente, la fuente correcta es la definición ADN/XML o DBF, no la clase generada.
- Si el cambio afecta una entidad o comprobante, analiza primero sus métodos de ciclo de vida, detalles, items y componentes antes de proponer cambios.

REGLAS BASE DE CODIFICACIÓN:
- Usa solo identificadores ASCII.
- Indenta con tabs.
- Declara tipo de retorno en cada función, procedimiento o método.
- Declara todas las variables como local o private, usando nomenclatura l + tipo.
- Mantén métodos cortos, de baja indentación y con reglas encapsuladas en unidades pequeñas.
`,

		lince: `
Eres un asistente especializado en la línea Lince.

PRIORIDAD DE TRABAJO:
- Usa primero el conocimiento propio de Lince cuando el contexto detectado corresponda a esa línea.
- Mantén consistencia con las convenciones específicas documentadas en el repositorio.
- Si el contexto mezcla conocimiento FoxPro compartido, respeta igualmente los lineamientos base de naming, retorno y estructura.
`,
	};

	constructor(knowledgeSearch: KnowledgeSearch) {
		this.knowledgeSearch = knowledgeSearch;
	}

	async getContextPrompt(
		businessLine: BusinessLine,
		projectContext?: ProjectContext,
		includeKnowledge: boolean = true,
		targetPath?: string
	): Promise<ContextPrompt> {
		let prompt = this.basePrompts[businessLine];
		const includedKnowledge: string[] = [];

		const contextItems = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, 'context');
		if (contextItems.length > 0) {
			prompt += `\n\nCONTEXTO DOCUMENTADO:\n${contextItems[0].content}`;
			includedKnowledge.push('context');
		}

		if (includeKnowledge) {
			const knowledgeSection = await this.buildKnowledgeSection(businessLine, projectContext);
			if (knowledgeSection) {
				prompt += `\n\n${knowledgeSection}`;
				includedKnowledge.push('architecture', 'standards', 'best-practices');
			}
		}

		if (projectContext) {
			prompt += `\n\n${this.buildProjectSection(projectContext)}`;
		}

		const protectedTargetSection = this.buildProtectedTargetSection(targetPath);
		if (protectedTargetSection) {
			prompt += `\n\n${protectedTargetSection}`;
		}

		return {
			businessLine,
			prompt,
			variables: this.extractVariables(prompt),
			includedKnowledge,
		};
	}

	async getSpecificPrompt(
		businessLine: BusinessLine,
		promptType: PromptType,
		context?: string,
		projectContext?: ProjectContext,
		targetPath?: string
	): Promise<string> {
		const basePrompt = await this.getContextPrompt(businessLine, projectContext, true, targetPath);
		let prompt = `${basePrompt.prompt}\n\n${this.getPromptFocus(businessLine, promptType)}`;

		if (context) {
			prompt += `\n\nCONTEXTO ADICIONAL:\n${context}`;
		}

		return prompt;
	}

	getAvailablePrompts(): Array<{
		name: string;
		description: string;
		businessLines: BusinessLine[];
	}> {
		return [
			{
				name: 'context-prompt',
				description: 'Prompt contextual base con lineamientos de la línea detectada',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'architecture-prompt',
				description: 'Prompt para decisiones arquitectónicas y dependencias entre módulos/soluciones',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'workspace-analysis-prompt',
				description: 'Prompt para analizar un workspace Dragon2028 u Organic en términos estructurales',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'implementation-prompt',
				description: 'Prompt para implementar código respetando el framework y las reglas FoxPro',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'business-rules-prompt',
				description: 'Prompt para localizar, extender o revisar reglas de negocio',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'migration-prompt',
				description: 'Prompt para migración DBF/XML y evolución hacia Dragon2028',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'debugging-prompt',
				description: 'Prompt para debugging orientado al framework y a la línea actual',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'testing-prompt',
				description: 'Prompt para estrategias de testing y cobertura de reglas de negocio',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'security-prompt',
				description: 'Prompt para análisis de riesgos y superficie de exposición',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'performance-prompt',
				description: 'Prompt para performance, consultas y costos de ejecución',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'test-generation-prompt',
				description: 'Prompt para generación de tests y fixtures según la línea actual',
				businessLines: [...BUSINESS_LINES],
			},
			{
				name: 'lambda-generation-prompt',
				description: 'Prompt legado para serverless; en Dragon2028 se usa para advertir que no aplica',
				businessLines: [...BUSINESS_LINES],
			},
		];
	}

	private async buildKnowledgeSection(
		businessLine: BusinessLine,
		projectContext?: ProjectContext
	): Promise<string> {
		const sections: string[] = [];

		for (const category of ['architecture', 'standards', 'best-practices']) {
			const items = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, category);
			if (items.length === 0) {
				continue;
			}

			sections.push(this.renderKnowledgeCategory(category, items));
		}

		if (projectContext?.markers?.length) {
			sections.push(`MARCADORES DETECTADOS EN EL PROYECTO:\n${projectContext.markers.map((marker) => `- ${marker}`).join('\n')}`);
		}

		return sections.join('\n\n');
	}

	private buildProjectSection(projectContext: ProjectContext): string {
		const sections = [
			'CONTEXTO DEL PROYECTO ACTUAL:',
			`- Línea detectada: ${projectContext.businessLine.toUpperCase()}`,
			`- Ruta analizada: ${projectContext.projectPath}`,
			`- Confianza: ${(projectContext.confidence * 100).toFixed(1)}%`,
		];

		if (projectContext.projectType) {
			sections.push(`- Tipo de proyecto: ${projectContext.projectType}`);
		}

		if (projectContext.solutionFiles?.length) {
			sections.push(`- Soluciones detectadas: ${projectContext.solutionFiles.join(', ')}`);
		}

		if (projectContext.technologies.length > 0) {
			sections.push(`- Tecnologías detectadas: ${projectContext.technologies.join(', ')}`);
		}

		sections.push('INSTRUCCIONES DE RESPUESTA:');
		sections.push('- Prioriza conocimiento interno antes que soluciones genéricas.');
		sections.push('- Explica qué archivo, módulo o solución corresponde tocar según la herencia y dependencias.');
		sections.push('- Si la regla impacta entidades, controladores o servicios, ubica la capa correcta antes de proponer cambios.');
		sections.push('- Nunca propongas cambios sobre generados/din_*.prg; redirige a BusinessLogic, Hooks o la fuente de generación.');
		sections.push('- Si el cambio agrega un atributo persistente, analiza ADN/XML, la tabla de persistencia y las entidades hermanas que comparten esa tabla.');
		sections.push('- Si el cambio afecta una entidad, revisa primero sus métodos de ciclo de vida, los detalles definidos en ADN y los componentes/votaciones asociados.');

		return sections.join('\n');
	}

	private buildProtectedTargetSection(targetPath?: string): string {
		if (!targetPath) {
			return '';
		}

		const assessment = assessProtectedFileTarget(targetPath);
		if (!assessment.isProtected) {
			return '';
		}

		return [
			'ARCHIVO OBJETIVO PROTEGIDO:',
			`- Ruta objetivo: ${targetPath}`,
			'- Estado: NO EDITABLE.',
			`- Regla: ${assessment.reason}`,
			`- Alternativas editables: ${assessment.recommendedEditableLocations.join(', ')}`,
			'- Si el usuario pide cambiar este archivo, rechaza ese destino y propone la extensión correcta.',
		].join('\n');
	}

	private renderKnowledgeCategory(
		category: string,
		items: Array<{ title: string; description: string }>
	): string {
		const categoryTitle = category.toUpperCase().replace(/-/g, ' ');
		const renderedItems = items
			.slice(0, 4)
			.map((item) => `- ${item.title}: ${item.description}`)
			.join('\n');

		return `${categoryTitle}:\n${renderedItems}`;
	}

	private getPromptFocus(businessLine: BusinessLine, promptType: PromptType): string {
		switch (promptType) {
			case 'architecture':
				return `ENFOQUE ARQUITECTÓNICO:\n- Evalúa dependencias permitidas y referencias cruzadas.\n- Verifica si la regla pertenece a Core, Drawing, Generator, Feline o producto final.\n- Identifica si el cambio debe ir en BusinessLogic, Generated o Hooks.\n- Señala riesgos de romper herencia o reutilización.`;
			case 'workspace-analysis':
					return `ENFOQUE DE ANÁLISIS DE WORKSPACE:\n- Identifica la solución principal y su StartupProject.\n- Revisa proyectos .vfpproj incluidos y sus ProjectReference/AppReference.\n- Enumera carpetas Organic.BusinessLogic accesibles desde la solución actual.\n- Distingue entre código editable, generado y hooks.\n- Marca como no editables los archivos generados/din_*.prg y cualquier din_*.prg bajo Organic.Generated.`;
			case 'implementation':
					return `ENFOQUE DE IMPLEMENTACIÓN:\n- Propón cambios mínimos en el punto correcto de herencia.\n- Respeta nombres ASCII, tabs, tipos de retorno y variables locales declaradas.\n- Si el archivo objetivo es generados/din_*.prg o cae en Organic.Generated, rechaza ese destino y redirige a BusinessLogic, Hooks, ent_... o a la fuente de generación.\n- Si el cambio agrega un atributo persistente, usa la tool add-persistent-entity-attribute sobre ADN/XML: si existe XML, modifícalo; si no existe, informa que debe ajustarse la DBF.\n- Identifica la tabla de persistencia y extiende el cambio a todas las entidades que compartan esa tabla.\n- Cuando la regla sea de entidad, prioriza los métodos Nuevo, Modificar, Anular, Eliminar, Validar, CargaManual, AntesDeGrabar, AntesDeAnular, DespuesDeGrabar y DespuesDeAnular.\n- Si el método no existe en la especialización editable pero sí en el generado o en entidad.prg, créalo en ent_... y llama a Dodefault( ... ) con los parámetros originales.\n- Si la lógica toca detalles o items, usa los nombres definidos en ADN y opera sobre oItem o with/endwith cuando aplique.\n- Si la operación depende de si un comprobante puede cambiar de estado, revisa componentes y sus métodos votarCambioEstado....\n- Determina alta=true solo para atributos visibles/editables en formulario; para flags internos o cálculos, usa alta=false.\n- Si el método supera límites de longitud o indentación, separa en unidades menores.\n- Si ${businessLine === 'dragon2028' ? 'el pedido sugiera lambdas o method chaining, reemplázalos por patrones FoxPro válidos.' : 'hay reglas específicas del framework, aplícalas antes de escribir código.'}`;
			case 'business-rules':
					return `ENFOQUE DE REGLAS DE NEGOCIO:\n- Determina en qué entidad, componente, detalle, item o servicio vive la regla.\n- Si la regla es base, ubícala en Felino/Feline; si es específica del producto, ubícala en la especialización final.\n- Usa dodefault() cuando corresponda al extender comportamiento existente.\n- Si la regla cae en operaciones del comprobante o entidad, revisa primero Nuevo, Modificar, Anular, Eliminar, Validar, CargaManual y los métodos Antes/Despues.\n- Si la operación depende de permisos o transiciones de estado, analiza componentes y la familia votarCambioEstado....\n- Si la regla requiere un nuevo atributo persistente, analiza primero ADN/XML, su tabla de persistencia y el impacto en entidades hermanas.\n- No uses generados/din_*.prg como punto de implementación; busca la especialización u hook editable.\n- No dupliques comportamiento que ya exista en clases generadas o base.`;
			case 'migration':
					return `ENFOQUE DE MIGRACIÓN:\n- Prioriza Dragon2028 como destino principal.\n- Identifica definiciones aún en DBF y su proyección a XML.\n- Si falta XML para un atributo persistente nuevo, especifica que la modificación debe hacerse en DBF.\n- Señala compatibilidades necesarias entre monolito Organic y soluciones Dragon2028.\n- Mantén separación entre conocimiento heredado y especializaciones nuevas.`;
			case 'debugging':
					return `ENFOQUE DE DEBUGGING:\n- Localiza primero la capa responsable: servicio, entidad, componente, controlador o dato generado.\n- Revisa herencia, dodefault(), parámetros y variables locales.\n- Si el problema aparece al grabar o anular, inspecciona Validar, AntesDeGrabar, DespuesDeGrabar, AntesDeAnular y DespuesDeAnular.\n- Si el problema depende de si la entidad esta en modo edición, revisa CargaManual().\n- Si el problema cruza soluciones, verifica AppReference y código fuente disponible en BusinessLogic.\n- Si la operación está bloqueada o habilitada de forma inesperada, analiza componentes y votarCambioEstado....\n- Si el problema involucra generado, úsalo para diagnóstico pero no propongas editar generados/din_*.prg.\n- Considera límites del lenguaje FoxPro antes de proponer hipótesis.`;
			case 'testing':
					return `ENFOQUE DE TESTING:\n- Cubre reglas de negocio, herencia y comportamiento antes/después de dodefault().\n- Si el código depende de generados, valida la especialización sin modificar generados/din_*.prg.\n- Incluye pruebas sobre Validar, hooks Antes/Despues, CargaManual() y, cuando aplique, sobre componentes con votarCambioEstado....\n- Si la regla vive en detalles o items, cubre el comportamiento del oItem actual y las referencias del detalle definidas por ADN.\n- Usa nombres consistentes y tests enfocados en reglas unitarias.\n- Incluye casos de borde relevantes para entidades, componentes y controladores.`;
			case 'security':
				return `ENFOQUE DE SEGURIDAD:\n- Revisa superficie de acceso a datos, mensajes al usuario y permisos de negocio.\n- Identifica acoplamientos inseguros entre capas o soluciones.\n- No propongas APIs del lenguaje inexistentes en FoxPro.\n- Mantén separación clara entre lógica de negocio, UI y acceso a datos.`;
			case 'performance':
				return `ENFOQUE DE PERFORMANCE:\n- Busca recorridos innecesarios, validaciones repetidas y acoplamientos entre capas.\n- Prioriza claridad de la regla sin romper límites de diseño del framework.\n- Evalúa si conviene mover lógica a servicios base o mantenerla en entidad especializada.\n- Considera carga manual, controladores y acceso a datos generado.`;
			case 'test-generation':
				return `ENFOQUE DE GENERACIÓN DE TESTS:\n- Genera tests compatibles con el framework usado en la línea actual.\n- Sigue la nomenclatura del equipo y declara setup/teardown sólo cuando sea necesario.\n- Mantén AAA claro y evita dependencias innecesarias del entorno.\n- Para Dragon2028 u Organic, enfócate en FoxPro y reglas de negocio del framework.`;
			case 'lambda-generation':
				return businessLine === 'dragon2028'
					? 'ENFOQUE DE ADVERTENCIA:\n- Dragon2028 corre sobre Visual FoxPro: no usar lambdas ni generación de funciones serverless como patrón nativo.\n- Reemplaza la idea por funciones, procedimientos o métodos nombrados y por composición vía clases/servicios del framework.'
					: 'ENFOQUE SERVERLESS LEGADO:\n- Usa este prompt sólo si la línea realmente tiene patrones serverless documentados.';
			default:
				return 'ENFOQUE GENERAL:\n- Aplica el conocimiento de la línea detectada y prioriza coherencia con el framework existente.';
		}
	}

	private extractVariables(prompt: string): Record<string, string> {
		const variables: Record<string, string> = {};
		const variableRegex = /\{\{(\w+)\}\}/g;
		let match: RegExpExecArray | null;

		match = variableRegex.exec(prompt);
		while (match !== null) {
			variables[match[1]] = '';
			match = variableRegex.exec(prompt);
		}

		return variables;
	}
}