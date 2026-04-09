import * as fs from 'fs-extra';
import * as path from 'path';
import { glob } from 'glob';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import {
	PersistentAttributeAltaDecision,
	PersistentAttributeFileChange,
	PersistentEntityAttributeRequest,
	PersistentEntityAttributeResult,
	PersistentEntityDefinitionMatch,
} from '../types';

type PlainObject = Record<string, unknown>;

type XmlDocumentContext = {
	filePath: string;
	parsedDocument: PlainObject;
	xmlDeclaration?: string;
	entityDefinitions: XmlEntityDefinitionCandidate[];
};

type XmlEntityDefinitionCandidate = {
	document: XmlDocumentContext;
	entityRef: PlainObject;
	path: string[];
	entityName: string;
	entityType?: string;
	tableName?: string;
	attributeCount: number;
	attributeCollectionKey?: string;
	attributeItemKey?: string;
	attributeNameKey?: string;
	attributeTypeKey?: string;
	attributeDomainKey?: string;
	attributeDescriptionKey?: string;
	attributeAltaKey?: string;
	attributeColumnKey?: string;
	attributeSample?: PlainObject;
	attributeExists: boolean;
};

const ENTITY_NAME_KEYS = ['nombre', 'name', 'entidad', 'entity', 'nombreentidad', 'entityname'];
const ENTITY_TYPE_KEYS = ['tipo', 'type', 'tipoentidad', 'entitytype'];
const TABLE_KEYS = ['tabla', 'table', 'nombretabla', 'tablename', 'tablapersistencia', 'persistenciatabla'];
const ATTRIBUTE_COLLECTION_KEYS = ['atributos', 'attributes', 'campos', 'fields', 'propiedades', 'properties'];
const ATTRIBUTE_ITEM_KEYS = ['atributo', 'attribute', 'campo', 'field', 'propiedad', 'property'];
const ATTRIBUTE_NAME_KEYS = ['nombre', 'name', 'atributo', 'attribute', 'campo', 'field', 'propiedad', 'property'];
const ATTRIBUTE_TYPE_KEYS = ['tipo', 'type'];
const ATTRIBUTE_DOMAIN_KEYS = ['dominio', 'domain'];
const ATTRIBUTE_DESCRIPTION_KEYS = ['descripcion', 'description', 'detalle'];
const ATTRIBUTE_ALTA_KEYS = ['alta'];
const ATTRIBUTE_COLUMN_KEYS = ['campo', 'field', 'columna', 'column'];

const SHARED_TABLE_ENTITY_FAMILIES = [
	{
		tableName: 'comprobantev',
		entities: ['factura', 'notadecredito', 'notadedebito', 'facturafiscal', 'facturaelectronica'],
	},
];

export class AdnDefinitionManager {
	private parser = new XMLParser({
		ignoreAttributes: false,
		attributeNamePrefix: '@_',
		allowBooleanAttributes: true,
		parseTagValue: false,
		parseAttributeValue: false,
		trimValues: false,
	});

	private builder = new XMLBuilder({
		ignoreAttributes: false,
		attributeNamePrefix: '@_',
		format: true,
		suppressBooleanAttributes: false,
	});

	async addPersistentAttribute(request: PersistentEntityAttributeRequest): Promise<PersistentEntityAttributeResult> {
		const workspacePath = await this.resolveWorkspacePath(request.workspacePath);
		const xmlDefinitionCandidates = await this.findXmlDefinitionFiles(workspacePath);
		const dbfDefinitionCandidates = await this.findDbfDefinitionFiles(workspacePath);
		const altaDecision = this.inferAltaDecision(request);
		const analysis: string[] = [
			`Alta inferida: ${altaDecision.value ? 'true' : 'false'} (${altaDecision.confidence}).`,
			...altaDecision.rationale,
		];

		const xmlDocuments = await this.loadXmlDocuments(xmlDefinitionCandidates, request.attributeName);
		const allDefinitions = xmlDocuments.flatMap((document) => document.entityDefinitions);
		const primaryDefinitions = this.findPrimaryDefinitions(request.entityName, allDefinitions);

		if (primaryDefinitions.length === 0) {
			analysis.push('No se encontró una definición XML correspondiente para la entidad solicitada.');
			analysis.push('Corresponde al programador modificar las DBF de ADN y luego regenerar el código.');

			return {
				request: { ...request, workspacePath },
				altaDecision,
				xmlDefinitionFound: false,
				xmlDefinitionCandidates,
				dbfDefinitionCandidates,
				primaryEntities: [],
				impactedEntities: [],
				requiresManualDbfChange: true,
				analysis,
				fileChanges: [],
			};
		}

		const persistenceTable = this.resolvePersistenceTable(request.entityName, primaryDefinitions, allDefinitions, analysis);
		const impactedDefinitions = this.resolveImpactedDefinitions(
			request.entityName,
			persistenceTable,
			primaryDefinitions,
			allDefinitions,
			analysis
		);

		const fileChanges = request.applyChanges
			? await this.applyAttributeChange(impactedDefinitions, request, altaDecision)
			: impactedDefinitions.map((definition) => ({
				filePath: definition.document.filePath,
				entityNames: [definition.entityName],
				status: definition.attributeExists ? ('already-present' as const) : ('analyzed-only' as const),
				reason: definition.attributeExists
					? `El atributo ${request.attributeName} ya existe en ${definition.entityName}.`
					: 'Análisis realizado sin escribir cambios en XML (applyChanges=false).',
			}));

		if (!request.applyChanges) {
			analysis.push('No se escribieron cambios porque applyChanges=false.');
		}

		if (persistenceTable && impactedDefinitions.length === 1) {
			analysis.push(`La entidad ${impactedDefinitions[0].entityName} parece persistir uno a uno en la tabla ${persistenceTable}.`);
		}

		return {
			request: { ...request, workspacePath },
			altaDecision,
			xmlDefinitionFound: true,
			xmlDefinitionCandidates,
			dbfDefinitionCandidates,
			primaryEntities: primaryDefinitions.map((definition) => this.toDefinitionMatch(definition)),
			impactedEntities: impactedDefinitions.map((definition) => this.toDefinitionMatch(definition)),
			persistenceTable,
			requiresManualDbfChange: false,
			analysis,
			fileChanges,
		};
	}

	private async resolveWorkspacePath(workspacePath: string): Promise<string> {
		if (!(await fs.pathExists(workspacePath))) {
			throw new Error(`workspacePath does not exist: ${workspacePath}`);
		}

		const stats = await fs.stat(workspacePath);
		return stats.isDirectory() ? path.resolve(workspacePath) : path.dirname(path.resolve(workspacePath));
	}

	private async findXmlDefinitionFiles(workspacePath: string): Promise<string[]> {
		const files = await glob('**/{adn,ADN}/**/*.xml', {
			cwd: workspacePath,
			absolute: true,
			nodir: true,
			windowsPathsNoEscape: true,
		});

		return files.sort();
	}

	private async findDbfDefinitionFiles(workspacePath: string): Promise<string[]> {
		const files = await glob('**/{adn,ADN}/**/*.dbf', {
			cwd: workspacePath,
			absolute: true,
			nodir: true,
			windowsPathsNoEscape: true,
		});

		return files.sort();
	}

	private async loadXmlDocuments(
		xmlFiles: string[],
		attributeName: string
	): Promise<XmlDocumentContext[]> {
		const documents: XmlDocumentContext[] = [];

		for (const filePath of xmlFiles) {
			try {
				const rawContent = await fs.readFile(filePath, 'utf-8');
				const parsedDocument = this.parser.parse(rawContent) as PlainObject;
				const xmlDeclaration = rawContent.match(/^<\?xml[^?]*\?>/i)?.[0];
				const document: XmlDocumentContext = {
					filePath,
					parsedDocument,
					xmlDeclaration,
					entityDefinitions: [],
				};

				document.entityDefinitions = this.findEntityDefinitions(document, attributeName);
				documents.push(document);
			} catch {
				// Ignorar XML inválidos o no parseables.
			}
		}

		return documents;
	}

	private findEntityDefinitions(
		document: XmlDocumentContext,
		attributeName: string
	): XmlEntityDefinitionCandidate[] {
		const definitions: XmlEntityDefinitionCandidate[] = [];
		this.walkNode(document.parsedDocument, [], document, attributeName, definitions);
		return definitions;
	}

	private walkNode(
		node: unknown,
		currentPath: string[],
		document: XmlDocumentContext,
		attributeName: string,
		definitions: XmlEntityDefinitionCandidate[]
	): void {
		if (Array.isArray(node)) {
			node.forEach((item, index) => this.walkNode(item, [...currentPath, String(index)], document, attributeName, definitions));
			return;
		}

		if (!this.isPlainObject(node)) {
			return;
		}

		const entityName = this.extractStringValue(node, ENTITY_NAME_KEYS);
		const tableName = this.extractStringValue(node, TABLE_KEYS);
		const entityType = this.extractStringValue(node, ENTITY_TYPE_KEYS);
		const attributeMetadata = this.inspectAttributeMetadata(node);

		if (entityName && (attributeMetadata.attributeCount > 0 || !!tableName || this.currentNodeLooksEntity(currentPath))) {
			definitions.push({
				document,
				entityRef: node,
				path: currentPath,
				entityName,
				entityType: entityType || undefined,
				tableName: tableName || undefined,
				attributeCount: attributeMetadata.attributeCount,
				attributeCollectionKey: attributeMetadata.collectionKey,
				attributeItemKey: attributeMetadata.itemKey,
				attributeNameKey: attributeMetadata.attributeNameKey,
				attributeTypeKey: attributeMetadata.attributeTypeKey,
				attributeDomainKey: attributeMetadata.attributeDomainKey,
				attributeDescriptionKey: attributeMetadata.attributeDescriptionKey,
				attributeAltaKey: attributeMetadata.attributeAltaKey,
				attributeColumnKey: attributeMetadata.attributeColumnKey,
				attributeSample: attributeMetadata.sample,
				attributeExists: attributeMetadata.attributeNames.some(
					(existingAttribute) => this.normalizeName(existingAttribute) === this.normalizeName(attributeName)
				),
			});
		}

		for (const [key, value] of Object.entries(node)) {
			this.walkNode(value, [...currentPath, key], document, attributeName, definitions);
		}
	}

	private inspectAttributeMetadata(node: PlainObject): {
		attributeCount: number;
		attributeNames: string[];
		collectionKey?: string;
		itemKey?: string;
		attributeNameKey?: string;
		attributeTypeKey?: string;
		attributeDomainKey?: string;
		attributeDescriptionKey?: string;
		attributeAltaKey?: string;
		attributeColumnKey?: string;
		sample?: PlainObject;
	} {
		let collectionKey: string | undefined;
		let itemKey: string | undefined;
		let rawAttributes: unknown[] = [];

		for (const key of Object.keys(node)) {
			if (!this.matchesAnyKey(key, ATTRIBUTE_COLLECTION_KEYS)) {
				continue;
			}

			collectionKey = key;
			const value = node[key];
			if (Array.isArray(value)) {
				rawAttributes = value;
				break;
			}

			if (this.isPlainObject(value)) {
				for (const nestedKey of Object.keys(value)) {
					if (!this.matchesAnyKey(nestedKey, ATTRIBUTE_ITEM_KEYS)) {
						continue;
					}

					itemKey = nestedKey;
					const nestedValue = value[nestedKey];
					rawAttributes = Array.isArray(nestedValue) ? nestedValue : [nestedValue];
					break;
				}
			}

			if (rawAttributes.length > 0) {
				break;
			}
		}

		if (rawAttributes.length === 0) {
			for (const key of Object.keys(node)) {
				if (!this.matchesAnyKey(key, ATTRIBUTE_ITEM_KEYS)) {
					continue;
				}

				itemKey = key;
				rawAttributes = Array.isArray(node[key]) ? (node[key] as unknown[]) : [node[key]];
				break;
			}
		}

		const attributes = rawAttributes.filter((attribute) => this.isPlainObject(attribute)) as PlainObject[];
		const sample = attributes[0];
		const attributeNameKey = sample ? this.findExistingKey(sample, ATTRIBUTE_NAME_KEYS) : undefined;
		const attributeTypeKey = sample ? this.findExistingKey(sample, ATTRIBUTE_TYPE_KEYS) : undefined;
		const attributeDomainKey = sample ? this.findExistingKey(sample, ATTRIBUTE_DOMAIN_KEYS) : undefined;
		const attributeDescriptionKey = sample ? this.findExistingKey(sample, ATTRIBUTE_DESCRIPTION_KEYS) : undefined;
		const attributeAltaKey = sample ? this.findExistingKey(sample, ATTRIBUTE_ALTA_KEYS) : 'alta';
		const attributeColumnKey = sample ? this.findExistingKey(sample, ATTRIBUTE_COLUMN_KEYS) : undefined;
		const attributeNames = attributes
			.map((attribute) => this.extractStringValue(attribute, ATTRIBUTE_NAME_KEYS))
			.filter((name): name is string => !!name);

		return {
			attributeCount: attributes.length,
			attributeNames,
			collectionKey,
			itemKey,
			attributeNameKey: attributeNameKey || 'nombre',
			attributeTypeKey: attributeTypeKey || 'tipo',
			attributeDomainKey,
			attributeDescriptionKey,
			attributeAltaKey: attributeAltaKey || 'alta',
			attributeColumnKey,
			sample,
		};
	}

	private findPrimaryDefinitions(
		entityName: string,
		definitions: XmlEntityDefinitionCandidate[]
	): XmlEntityDefinitionCandidate[] {
		const normalizedEntityName = this.normalizeName(entityName);
		const exactMatches = definitions.filter(
			(definition) => this.normalizeName(definition.entityName) === normalizedEntityName
		);

		if (exactMatches.length > 0) {
			return this.deduplicateDefinitions(exactMatches);
		}

		const partialMatches = definitions.filter((definition) => {
			const normalizedDefinition = this.normalizeName(definition.entityName);
			return normalizedDefinition.includes(normalizedEntityName) || normalizedEntityName.includes(normalizedDefinition);
		});

		return this.deduplicateDefinitions(partialMatches);
	}

	private resolvePersistenceTable(
		entityName: string,
		primaryDefinitions: XmlEntityDefinitionCandidate[],
		allDefinitions: XmlEntityDefinitionCandidate[],
		analysis: string[]
	): string | undefined {
		const discoveredTable = primaryDefinitions.find((definition) => !!definition.tableName)?.tableName;
		if (discoveredTable) {
			analysis.push(`Tabla de persistencia detectada: ${discoveredTable}.`);
			return discoveredTable;
		}

		const family = this.findSharedTableFamily(entityName);
		if (!family) {
			analysis.push('No se pudo identificar la tabla de persistencia en XML.');
			return undefined;
		}

		const familyMatches = allDefinitions.filter((definition) =>
			family.entities.includes(this.normalizeName(definition.entityName))
		);

		if (familyMatches.length > 0) {
			analysis.push(`No se encontró tabla en la entidad, se usó la heurística de familia compartida ${family.tableName}.`);
			return family.tableName;
		}

		analysis.push('No se pudo identificar la tabla de persistencia en XML.');
		return undefined;
	}

	private resolveImpactedDefinitions(
		entityName: string,
		persistenceTable: string | undefined,
		primaryDefinitions: XmlEntityDefinitionCandidate[],
		allDefinitions: XmlEntityDefinitionCandidate[],
		analysis: string[]
	): XmlEntityDefinitionCandidate[] {
		if (!persistenceTable) {
			analysis.push('No se pudo expandir el impacto por tabla; se trabajará sobre la entidad solicitada.');
			return primaryDefinitions;
		}

		const normalizedTable = this.normalizeName(persistenceTable);
		const sameTableDefinitions = this.deduplicateDefinitions(
			allDefinitions.filter(
				(definition) => definition.tableName && this.normalizeName(definition.tableName) === normalizedTable
			)
		);

		if (sameTableDefinitions.length > 1) {
			analysis.push(
				`La tabla ${persistenceTable} es compartida por varias entidades: ${sameTableDefinitions.map((definition) => definition.entityName).join(', ')}.`
			);
			return sameTableDefinitions;
		}

		const family = this.findSharedTableFamily(entityName, persistenceTable);
		if (!family) {
			analysis.push(`La tabla ${persistenceTable} parece corresponder uno a uno con la entidad solicitada.`);
			return primaryDefinitions;
		}

		const familyDefinitions = this.deduplicateDefinitions(
			allDefinitions.filter((definition) => family.entities.includes(this.normalizeName(definition.entityName)))
		);

		if (familyDefinitions.length > 0) {
			analysis.push(
				`Se aplicará el cambio a todas las entidades de la familia ${persistenceTable}: ${familyDefinitions.map((definition) => definition.entityName).join(', ')}.`
			);
			return familyDefinitions;
		}

		analysis.push(`La tabla ${persistenceTable} parece corresponder uno a uno con la entidad solicitada.`);
		return primaryDefinitions;
	}

	private async applyAttributeChange(
		definitions: XmlEntityDefinitionCandidate[],
		request: PersistentEntityAttributeRequest,
		altaDecision: PersistentAttributeAltaDecision
	): Promise<PersistentAttributeFileChange[]> {
		const changesByFile = new Map<string, PersistentAttributeFileChange>();
		const modifiedDocuments = new Map<string, XmlDocumentContext>();

		for (const definition of definitions) {
			const currentChange = changesByFile.get(definition.document.filePath) || {
				filePath: definition.document.filePath,
				entityNames: [],
				status: 'skipped' as const,
				reason: '',
			};

			const attributes = this.ensureAttributeArray(definition);
			const alreadyExists = attributes.some((attribute) => {
				if (!this.isPlainObject(attribute)) {
					return false;
				}
				const existingName = this.extractStringValue(attribute, ATTRIBUTE_NAME_KEYS);
				return this.normalizeName(existingName || '') === this.normalizeName(request.attributeName);
			});

			if (alreadyExists) {
				currentChange.entityNames.push(definition.entityName);
				currentChange.status = 'already-present';
				currentChange.reason = `El atributo ${request.attributeName} ya estaba presente en las entidades indicadas.`;
				changesByFile.set(definition.document.filePath, currentChange);
				continue;
			}

			attributes.push(this.buildAttributeNode(definition, request, altaDecision));
			currentChange.entityNames.push(definition.entityName);
			currentChange.status = 'updated';
			currentChange.reason = `Se agregó el atributo ${request.attributeName} en las definiciones XML impactadas.`;
			changesByFile.set(definition.document.filePath, currentChange);
			modifiedDocuments.set(definition.document.filePath, definition.document);
		}

		for (const document of modifiedDocuments.values()) {
			let xmlContent = this.builder.build(document.parsedDocument);
			if (document.xmlDeclaration && !xmlContent.startsWith('<?xml')) {
				xmlContent = `${document.xmlDeclaration}\n${xmlContent}`;
			}

			await fs.writeFile(document.filePath, xmlContent, 'utf-8');
		}

		return Array.from(changesByFile.values());
	}

	private ensureAttributeArray(definition: XmlEntityDefinitionCandidate): PlainObject[] {
		const collectionKey = definition.attributeCollectionKey;
		const itemKey = definition.attributeItemKey;

		if (collectionKey) {
			const collectionValue = definition.entityRef[collectionKey];
			if (Array.isArray(collectionValue)) {
				return collectionValue as PlainObject[];
			}

			if (this.isPlainObject(collectionValue)) {
				if (itemKey) {
					const itemValue = collectionValue[itemKey];
					if (Array.isArray(itemValue)) {
						return itemValue as PlainObject[];
					}

					if (this.isPlainObject(itemValue)) {
						(collectionValue as PlainObject)[itemKey] = [itemValue];
						return (collectionValue[itemKey] as PlainObject[]);
					}

					(collectionValue as PlainObject)[itemKey] = [];
					return collectionValue[itemKey] as PlainObject[];
				}
			}
		}

		definition.entityRef.atributos = { atributo: [] };
		definition.attributeCollectionKey = 'atributos';
		definition.attributeItemKey = 'atributo';
		definition.attributeNameKey = definition.attributeNameKey || 'nombre';
		definition.attributeTypeKey = definition.attributeTypeKey || 'tipo';
		definition.attributeAltaKey = definition.attributeAltaKey || 'alta';
		return (definition.entityRef.atributos as PlainObject).atributo as PlainObject[];
	}

	private buildAttributeNode(
		definition: XmlEntityDefinitionCandidate,
		request: PersistentEntityAttributeRequest,
		altaDecision: PersistentAttributeAltaDecision
	): PlainObject {
		const attributeNode: PlainObject = {};
		const nameKey = definition.attributeNameKey || 'nombre';
		const typeKey = definition.attributeTypeKey || 'tipo';
		const altaKey = definition.attributeAltaKey || 'alta';

		attributeNode[nameKey] = request.attributeName;
		attributeNode[typeKey] = request.attributeType;
		attributeNode[altaKey] = this.formatBooleanValue(
			definition.attributeSample?.[altaKey],
			altaDecision.value
		);

		const domainKey = definition.attributeDomainKey;
		if (domainKey && request.domainName) {
			attributeNode[domainKey] = request.domainName;
		}

		const descriptionKey = definition.attributeDescriptionKey;
		if (descriptionKey && (request.description || request.purpose)) {
			attributeNode[descriptionKey] = request.description || request.purpose || '';
		}

		const columnKey = definition.attributeColumnKey;
		if (columnKey) {
			attributeNode[columnKey] = request.columnName || request.attributeName;
		}

		if (!descriptionKey && request.description) {
			attributeNode.descripcion = request.description;
		}

		if (!domainKey && request.domainName) {
			attributeNode.dominio = request.domainName;
		}

		if (!columnKey && request.columnName) {
			attributeNode.campo = request.columnName;
		}

		return attributeNode;
	}

	private inferAltaDecision(request: PersistentEntityAttributeRequest): PersistentAttributeAltaDecision {
		if (typeof request.visibleInForm === 'boolean') {
			return {
				value: request.visibleInForm,
				confidence: 'high',
				rationale: [
					`Se usó el valor explícito visibleInForm=${request.visibleInForm ? 'true' : 'false'} para definir alta.`,
				],
			};
		}

		const analysisText = `${request.attributeName} ${request.description || ''} ${request.purpose || ''}`.toLowerCase();
		const explicitVisiblePhrases = ['visible en formulario', 'mostrar en formulario', 'permitir cambiar', 'editable por el usuario', 'editable por usuario'];
		const explicitInternalPhrases = ['no visible', 'no editable', 'no mostrar', 'no se muestra', 'solo interno', 'solo sistema'];
		const visibleHints = ['mostrar', 'visible', 'formulario', 'usuario', 'editar', 'ingresar', 'pantalla', 'consulta'];
		const internalHints = ['interno', 'flag', 'calculo', 'calculado', 'resultado', 'sistema', 'auxiliar', 'cache', 'control'];

		const explicitVisibleMatches = explicitVisiblePhrases.filter((hint) => analysisText.includes(hint));
		const explicitInternalMatches = explicitInternalPhrases.filter((hint) => analysisText.includes(hint));

		if (explicitInternalMatches.length > 0) {
			return {
				value: false,
				confidence: 'high',
				rationale: [
					`Se detectaron frases explícitas de uso interno/no visible (${explicitInternalMatches.join(', ')}), por lo que alta=false.`,
				],
			};
		}

		if (explicitVisibleMatches.length > 0) {
			return {
				value: true,
				confidence: 'high',
				rationale: [
					`Se detectaron frases explícitas de exposición en formulario (${explicitVisibleMatches.join(', ')}), por lo que alta=true.`,
				],
			};
		}

		const visibleMatches = visibleHints.filter((hint) => analysisText.includes(hint));
		const internalMatches = internalHints.filter((hint) => analysisText.includes(hint));

		if (internalMatches.length > 0 && visibleMatches.length === 0) {
			return {
				value: false,
				confidence: 'high',
				rationale: [
					`Se detectaron señales de atributo interno/no editable (${internalMatches.join(', ')}), por lo que alta=false.`,
				],
			};
		}

		if (visibleMatches.length > 0 && internalMatches.length === 0) {
			return {
				value: true,
				confidence: 'high',
				rationale: [
					`Se detectaron señales de atributo visible o editable en formulario (${visibleMatches.join(', ')}), por lo que alta=true.`,
				],
			};
		}

		if (visibleMatches.length > 0 && internalMatches.length > 0) {
			return {
				value: false,
				confidence: 'medium',
				rationale: [
					`Hay señales mixtas (${visibleMatches.join(', ')} vs ${internalMatches.join(', ')}); se elige alta=false por seguridad y requiere revisión humana.`,
				],
			};
		}

		return {
			value: false,
			confidence: 'low',
			rationale: [
				'No se encontraron evidencias suficientes para exponer el atributo en formularios; se propone alta=false hasta revisión funcional.',
			],
		};
	}

	private toDefinitionMatch(definition: XmlEntityDefinitionCandidate): PersistentEntityDefinitionMatch {
		return {
			entityName: definition.entityName,
			entityType: definition.entityType,
			tableName: definition.tableName,
			filePath: definition.document.filePath,
			sourceKind: 'xml',
			attributeCount: definition.attributeCount,
			attributeExists: definition.attributeExists,
		};
	}

	private deduplicateDefinitions(definitions: XmlEntityDefinitionCandidate[]): XmlEntityDefinitionCandidate[] {
		const seen = new Set<string>();
		return definitions.filter((definition) => {
			const key = `${definition.document.filePath}::${definition.path.join('/')}`;
			if (seen.has(key)) {
				return false;
			}
			seen.add(key);
			return true;
		});
	}

	private findSharedTableFamily(entityName: string, tableName?: string) {
		const normalizedEntityName = this.normalizeName(entityName);
		const normalizedTableName = tableName ? this.normalizeName(tableName) : undefined;
		return SHARED_TABLE_ENTITY_FAMILIES.find((family) =>
			family.entities.includes(normalizedEntityName) || (normalizedTableName && this.normalizeName(family.tableName) === normalizedTableName)
		);
	}

	private extractStringValue(node: PlainObject, candidateKeys: string[]): string | null {
		const existingKey = this.findExistingKey(node, candidateKeys);
		if (!existingKey) {
			return null;
		}

		const value = node[existingKey];
		if (typeof value === 'string') {
			return value.trim();
		}

		if (typeof value === 'number' || typeof value === 'boolean') {
			return String(value);
		}

		return null;
	}

	private findExistingKey(node: PlainObject, candidateKeys: string[]): string | undefined {
		return Object.keys(node).find((key) => this.matchesAnyKey(key, candidateKeys));
	}

	private matchesAnyKey(key: string, candidateKeys: string[]): boolean {
		const normalizedKey = this.normalizeName(key);
		return candidateKeys.some((candidate) => this.normalizeName(candidate) === normalizedKey);
	}

	private currentNodeLooksEntity(pathSegments: string[]): boolean {
		const relevantSegments = pathSegments.slice(-2).map((segment) => this.normalizeName(segment));
		return relevantSegments.some((segment) => ['entidad', 'entity', 'entidades', 'entities'].includes(segment));
	}

	private formatBooleanValue(sampleValue: unknown, value: boolean): boolean | number | string {
		if (typeof sampleValue === 'boolean') {
			return value;
		}

		if (typeof sampleValue === 'number') {
			return value ? 1 : 0;
		}

		if (typeof sampleValue === 'string') {
			const normalizedSample = sampleValue.trim().toLowerCase();
			if (normalizedSample === '.t.' || normalizedSample === '.f.') {
				return value ? '.T.' : '.F.';
			}

			if (normalizedSample === '1' || normalizedSample === '0') {
				return value ? '1' : '0';
			}

			return value ? 'true' : 'false';
		}

		return value ? 'true' : 'false';
	}

	private normalizeName(value: string): string {
		return value
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/[^a-zA-Z0-9]/g, '')
			.toLowerCase();
	}

	private isPlainObject(value: unknown): value is PlainObject {
		return !!value && typeof value === 'object' && !Array.isArray(value);
	}
}