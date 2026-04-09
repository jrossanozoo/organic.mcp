import * as fs from 'fs-extra';
import * as path from 'path';
import { BusinessLine, ResourceInfo } from '../types';
import {
	PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES,
	PROTECTED_FOXPRO_FILE_PATTERNS,
	PROTECTED_FOXPRO_RULE_SUMMARY,
} from '../utils/foxpro-file-protection';
import { KnowledgeSearch } from '../utils/knowledge-search';

type ParsedResourceUri = {
	type:
		| 'category'
		| 'statistics'
		| 'index'
		| 'item'
		| 'template-file'
		| 'context-file'
		| 'comparison'
		| 'detection-rules'
		| 'business-lines'
		| 'edit-protection-rules';
	businessLine?: BusinessLine;
	category?: string;
	itemId?: string;
	fileName?: string;
};

/**
 * Manejador de recursos MCP para exponer el repositorio de conocimiento.
 */
export class ResourcesHandler {
	private knowledgeSearch: KnowledgeSearch;
	private knowledgeBasePath: string;

	constructor(knowledgeSearch: KnowledgeSearch, knowledgeBasePath: string) {
		this.knowledgeSearch = knowledgeSearch;
		this.knowledgeBasePath = knowledgeBasePath;
	}

	async listResources(): Promise<ResourceInfo[]> {
		const resources: ResourceInfo[] = [];
		const businessLines = await this.knowledgeSearch.listBusinessLines();

		for (const businessLine of businessLines) {
			const categories = await this.knowledgeSearch.listCategories(businessLine);
			for (const category of categories) {
				resources.push({
					uri: `knowledge://${businessLine}/${category}`,
					name: `${businessLine.toUpperCase()} - ${category}`,
					description: `Índice de conocimiento para ${businessLine} en la categoría ${category}`,
					mimeType: 'application/json',
				});
			}

			resources.push({
				uri: `knowledge://${businessLine}/statistics`,
				name: `${businessLine.toUpperCase()} - Statistics`,
				description: `Estadísticas del conocimiento disponible para ${businessLine}`,
				mimeType: 'application/json',
			});

			resources.push({
				uri: `knowledge://${businessLine}/index`,
				name: `${businessLine.toUpperCase()} - Full Index`,
				description: `Índice completo de categorías e ítems para ${businessLine}`,
				mimeType: 'application/json',
			});

			resources.push(...await this.listMarkdownResources(businessLine, 'templates', 'templates'));
			resources.push(...await this.listMarkdownResources(businessLine, 'context', 'context'));
		}

		resources.push({
			uri: 'knowledge://global/business-lines',
			name: 'Business Lines Overview',
			description: 'Resumen de líneas de negocio, foco y posicionamiento actual',
			mimeType: 'application/json',
		});

		resources.push({
			uri: 'knowledge://global/comparison',
			name: 'Business Lines Comparison',
			description: 'Comparación conceptual entre Dragon2028, Organic y Lince',
			mimeType: 'application/json',
		});

		resources.push({
			uri: 'knowledge://global/detection-rules',
			name: 'Detection Rules',
			description: 'Reglas de detección de contexto para el MCP',
			mimeType: 'application/json',
		});

		resources.push({
			uri: 'knowledge://global/edit-protection-rules',
			name: 'Edit Protection Rules',
			description: 'Reglas de protección para archivos FoxPro generados no editables',
			mimeType: 'application/json',
		});

		return resources;
	}

	async getResource(uri: string): Promise<{ content: string; mimeType: string }> {
		const parsedUri = this.parseResourceUri(uri);

		switch (parsedUri.type) {
			case 'category':
				return this.getCategoryResource(parsedUri.businessLine!, parsedUri.category!);
			case 'statistics':
				return this.getStatisticsResource(parsedUri.businessLine!);
			case 'index':
				return this.getIndexResource(parsedUri.businessLine!);
			case 'item':
				return this.getKnowledgeItemResource(parsedUri.businessLine!, parsedUri.itemId!);
			case 'template-file':
				return this.getMarkdownResource(parsedUri.businessLine!, 'templates', parsedUri.fileName!);
			case 'context-file':
				return this.getMarkdownResource(parsedUri.businessLine!, 'context', parsedUri.fileName!);
			case 'comparison':
				return this.getComparisonResource();
			case 'detection-rules':
				return this.getDetectionRulesResource();
			case 'business-lines':
				return this.getBusinessLinesResource();
			case 'edit-protection-rules':
				return this.getEditProtectionRulesResource();
			default:
				throw new Error(`Unknown resource type: ${uri}`);
		}
	}

	async searchResources(query: string): Promise<ResourceInfo[]> {
		const allResources = await this.listResources();
		const lowerQuery = query.toLowerCase();

		return allResources.filter((resource) =>
			resource.name.toLowerCase().includes(lowerQuery) ||
			resource.description?.toLowerCase().includes(lowerQuery) ||
			resource.uri.toLowerCase().includes(lowerQuery)
		);
	}

	async getResourcesByBusinessLine(businessLine: BusinessLine): Promise<ResourceInfo[]> {
		const allResources = await this.listResources();
		return allResources.filter((resource) =>
			resource.uri.startsWith(`knowledge://${businessLine}/`) ||
			resource.uri.startsWith(`templates://${businessLine}/`) ||
			resource.uri.startsWith(`context://${businessLine}/`)
		);
	}

	async resourceExists(uri: string): Promise<boolean> {
		try {
			await this.getResource(uri);
			return true;
		} catch {
			return false;
		}
	}

	private parseResourceUri(uri: string): ParsedResourceUri {
		const templateMatch = uri.match(/^templates:\/\/([^\/]+)\/([^\/]+)$/);
		if (templateMatch) {
			return {
				type: 'template-file',
				businessLine: templateMatch[1] as BusinessLine,
				fileName: templateMatch[2],
			};
		}

		const contextMatch = uri.match(/^context:\/\/([^\/]+)\/([^\/]+)$/);
		if (contextMatch) {
			return {
				type: 'context-file',
				businessLine: contextMatch[1] as BusinessLine,
				fileName: contextMatch[2],
			};
		}

		const knowledgeMatch = uri.match(/^knowledge:\/\/([^\/]+)\/([^\/]+)(?:\/([^\/]+))?$/);
		if (!knowledgeMatch) {
			throw new Error(`Invalid resource URI: ${uri}`);
		}

		const [, namespace, resource, subResource] = knowledgeMatch;
		if (namespace === 'global') {
			if (resource === 'comparison') {
				return { type: 'comparison' };
			}
			if (resource === 'detection-rules') {
				return { type: 'detection-rules' };
			}
			if (resource === 'business-lines') {
				return { type: 'business-lines' };
			}
			if (resource === 'edit-protection-rules') {
				return { type: 'edit-protection-rules' };
			}
		}

		const businessLine = namespace as BusinessLine;
		if (resource === 'statistics') {
			return { type: 'statistics', businessLine };
		}
		if (resource === 'index') {
			return { type: 'index', businessLine };
		}
		if (subResource) {
			return { type: 'item', businessLine, category: resource, itemId: subResource };
		}

		return { type: 'category', businessLine, category: resource };
	}

	private async getCategoryResource(
		businessLine: BusinessLine,
		category: string
	): Promise<{ content: string; mimeType: string }> {
		const items = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, category);
		const categoryData = {
			businessLine,
			category,
			totalItems: items.length,
			items: items.map((item) => ({
				id: item.id,
				title: item.title,
				description: item.description,
				tags: item.tags,
				uri: `knowledge://${businessLine}/${category}/${item.id}`,
				lastUpdated: item.lastUpdated,
				version: item.version,
			})),
			generatedAt: new Date().toISOString(),
		};

		return {
			content: JSON.stringify(categoryData, null, 2),
			mimeType: 'application/json',
		};
	}

	private async getStatisticsResource(
		businessLine: BusinessLine
	): Promise<{ content: string; mimeType: string }> {
		const stats = await this.knowledgeSearch.getStatistics(businessLine);
		return {
			content: JSON.stringify({ businessLine, ...stats, generatedAt: new Date().toISOString() }, null, 2),
			mimeType: 'application/json',
		};
	}

	private async getIndexResource(
		businessLine: BusinessLine
	): Promise<{ content: string; mimeType: string }> {
		const categories = await this.knowledgeSearch.listCategories(businessLine);
		const index: Record<string, unknown> = {
			businessLine,
			categories: {},
			totalItems: 0,
			generatedAt: new Date().toISOString(),
		};

		for (const category of categories) {
			const items = await this.knowledgeSearch.getKnowledgeByCategory(businessLine, category);
			(index.categories as Record<string, unknown>)[category] = {
				count: items.length,
				items: items.map((item) => ({
					id: item.id,
					title: item.title,
					description: item.description,
					uri: `knowledge://${businessLine}/${category}/${item.id}`,
				})),
			};
			index.totalItems = Number(index.totalItems) + items.length;
		}

		return {
			content: JSON.stringify(index, null, 2),
			mimeType: 'application/json',
		};
	}

	private async getKnowledgeItemResource(
		businessLine: BusinessLine,
		itemId: string
	): Promise<{ content: string; mimeType: string }> {
		const item = await this.knowledgeSearch.getKnowledgeItem(businessLine, itemId);
		if (!item) {
			throw new Error(`Knowledge item not found: ${itemId}`);
		}

		const relatedItems = await this.knowledgeSearch.getRelatedItems(businessLine, itemId);
		return {
			content: JSON.stringify(
				{
					...item,
					relatedItems: relatedItems.map((related) => ({
						id: related.id,
						title: related.title,
						description: related.description,
						category: related.category,
						uri: `knowledge://${businessLine}/${related.category}/${related.id}`,
					})),
				},
				null,
				2
			),
			mimeType: 'application/json',
		};
	}

	private async getMarkdownResource(
		businessLine: BusinessLine,
		section: 'templates' | 'context',
		fileName: string
	): Promise<{ content: string; mimeType: string }> {
		const filePath = path.join(this.knowledgeBasePath, businessLine, section, `${fileName}.md`);
		if (!(await fs.pathExists(filePath))) {
			throw new Error(`Resource file not found: ${filePath}`);
		}

		return {
			content: await fs.readFile(filePath, 'utf-8'),
			mimeType: 'text/markdown',
		};
	}

	private async getBusinessLinesResource(): Promise<{ content: string; mimeType: string }> {
		const businessLines = await this.knowledgeSearch.listBusinessLines();
		const data = {
			primaryLine: 'dragon2028',
			businessLines: businessLines.map((businessLine) => ({
				name: businessLine,
				focus: this.describeBusinessLine(businessLine),
			})),
			generatedAt: new Date().toISOString(),
		};

		return {
			content: JSON.stringify(data, null, 2),
			mimeType: 'application/json',
		};
	}

	private async getComparisonResource(): Promise<{ content: string; mimeType: string }> {
		const businessLines = await this.knowledgeSearch.listBusinessLines();
		const statistics = await Promise.all(
			businessLines.map(async (businessLine) => ({
				businessLine,
				stats: await this.knowledgeSearch.getStatistics(businessLine),
			}))
		);

		return {
			content: JSON.stringify(
				{
					primaryLine: 'dragon2028',
					lines: statistics.map(({ businessLine, stats }) => ({
						businessLine,
						focus: this.describeBusinessLine(businessLine),
						totalItems: stats.totalItems,
						categories: stats.categoryCounts,
					})),
					comparison: {
						dragon2028: 'Línea modular principal basada en soluciones dovfp y dependencias entre módulos.',
						organic: 'Línea monolítica heredada del framework Organic con subproyectos clásicos.',
						lince: 'Línea adicional con conocimiento propio cuando el contexto lo requiera.',
					},
					generatedAt: new Date().toISOString(),
				},
				null,
				2
			),
			mimeType: 'application/json',
		};
	}

	private async getDetectionRulesResource(): Promise<{ content: string; mimeType: string }> {
		const data = {
			rules: [
				{
					name: 'Dragon2028 Solution Detection',
					businessLine: 'dragon2028',
					markers: ['*.vfpsln', '*.vfpproj', 'Organic.BusinessLogic', 'Organic.Generated', 'AppReference'],
				},
				{
					name: 'Organic Monolith Detection',
					businessLine: 'organic',
					markers: ['Nucleo', 'Dibujante', 'Generadores', 'Felino', '*.dbf', 'din_', 'ent_'],
				},
				{
					name: 'Lince Repository Detection',
					businessLine: 'lince',
					markers: ['Lince', 'lynx', 'performance', 'cache'],
				},
			],
			generatedAt: new Date().toISOString(),
		};

		return {
			content: JSON.stringify(data, null, 2),
			mimeType: 'application/json',
		};
	}

	private async getEditProtectionRulesResource(): Promise<{ content: string; mimeType: string }> {
		const data = {
			rule: PROTECTED_FOXPRO_RULE_SUMMARY,
			appliesTo: ['dragon2028', 'organic'],
			protectedPatterns: PROTECTED_FOXPRO_FILE_PATTERNS,
			recommendedEditableLocations: PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES,
			behavior: [
				'No proponer parches ni ediciones sobre archivos protegidos.',
				'Usar el generado solo como referencia de diagnostico cuando sea necesario.',
				'Redirigir la implementacion a BusinessLogic, Hooks, clases ent_* o a la fuente de generacion.',
			],
			generatedAt: new Date().toISOString(),
		};

		return {
			content: JSON.stringify(data, null, 2),
			mimeType: 'application/json',
		};
	}

	private async listMarkdownResources(
		businessLine: BusinessLine,
		section: 'templates' | 'context',
		scheme: 'templates' | 'context'
	): Promise<ResourceInfo[]> {
		const sectionPath = path.join(this.knowledgeBasePath, businessLine, section);
		if (!(await fs.pathExists(sectionPath))) {
			return [];
		}

		const entries = await fs.readdir(sectionPath, { withFileTypes: true });
		return entries
			.filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
			.map((entry) => ({
				uri: `${scheme}://${businessLine}/${entry.name.replace(/\.md$/i, '')}`,
				name: `${businessLine.toUpperCase()} - ${section} - ${entry.name.replace(/\.md$/i, '')}`,
				description: `Documento ${section} para ${businessLine}: ${entry.name}`,
				mimeType: 'text/markdown',
			}));
	}

	private describeBusinessLine(businessLine: BusinessLine): string {
		switch (businessLine) {
			case 'dragon2028':
				return 'Línea principal modular basada en dovfp, soluciones hermanas y XML como evolución de definiciones.';
			case 'organic':
				return 'Línea monolítica del framework Organic con Nucleo, Dibujante, Generadores y Felino.';
			default:
				return 'Línea adicional con conocimiento específico de soporte.';
		}
	}
}