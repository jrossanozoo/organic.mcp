import * as fs from 'fs-extra';
import * as path from 'path';
import { glob } from 'glob';
import {
	BusinessLine,
	DetectionRule,
	DragonSiblingSolution,
	DragonSolutionAnalysis,
	DragonSolutionProject,
	ProjectContext,
} from '../types';

/**
 * Detector de contexto para identificar automáticamente la línea de negocio
 * y analizar workspaces Dragon2028 basados en .vfpsln/.vfpproj.
 */
export class ContextDetector {
	private knowledgeBasePath: string;

	private detectionRules: DetectionRule[] = [
		{
			name: 'Dragon2028 Solution Detection',
			businessLine: 'dragon2028',
			patterns: {
				files: ['*.vfpsln', '**/*.vfpproj'],
				directories: ['Organic.BusinessLogic', 'Organic.Generated', 'Organic.Hooks'],
				content: ['<Solution Version=', '<StartupProject>', '<ProjectReference', '<AppReference'],
			},
			weight: 160,
		},
		{
			name: 'Organic Monolith Detection',
			businessLine: 'organic',
			patterns: {
				files: ['**/*.prg', '**/*.dbf'],
				directories: ['Nucleo', 'Dibujante', 'Generadores', 'Felino', 'ColorYTalle', 'ZL'],
				content: ['define class', 'enddefine', 'dodefault()', 'din_', 'ent_', 'kontroler', 'oad'],
			},
			weight: 120,
		},
		{
			name: 'Lince Repository Detection',
			businessLine: 'lince',
			patterns: {
				files: ['**/*.prg', '**/*.vcx', '**/*.scx'],
				directories: ['Lince', 'lince', 'lynx'],
				content: ['lince', 'lynx', 'performance', 'throughput', 'cache'],
			},
			weight: 90,
		},
	];

	constructor(knowledgeBasePath: string = './src/knowledge') {
		this.knowledgeBasePath = knowledgeBasePath;
	}

	async detectContext(projectPath: string): Promise<ProjectContext> {
		const normalizedPath = await this.resolveProjectPath(projectPath);
		const scores: Record<BusinessLine, number> = {
			dragon2028: 0,
			organic: 0,
			lince: 0,
		};
		const markers = new Set<string>();
		const solutionFiles = await this.findSolutionFiles(normalizedPath);

		if (solutionFiles.length > 0) {
			scores.dragon2028 += 180;
			markers.add('dragon2028:vfpsln');
		}

		if (await this.hasFiles(normalizedPath, ['**/*.vfpproj'])) {
			scores.dragon2028 += 120;
			markers.add('dragon2028:vfpproj');
		}

		if (await this.hasDirectories(normalizedPath, ['Organic.BusinessLogic', 'Organic.Generated', 'Organic.Hooks'])) {
			scores.dragon2028 += 90;
			markers.add('dragon2028:solution-projects');
		}

		if (await this.hasDirectories(normalizedPath, ['Nucleo', 'Dibujante', 'Generadores', 'Felino'])) {
			scores.organic += 110;
			markers.add('organic:subprojects');
		}

		if (await this.hasFiles(normalizedPath, ['**/*.dbf'])) {
			scores.organic += 70;
			markers.add('organic:dbf');
		}

		for (const rule of this.detectionRules) {
			const ruleScore = await this.evaluateRule(rule, normalizedPath);
			scores[rule.businessLine] += ruleScore;
		}

		const technologies = await this.detectTechnologies(normalizedPath);
		const businessLine = this.pickWinner(scores);
		const confidence = this.calculateConfidence(scores, businessLine);

		return {
			businessLine,
			projectPath: normalizedPath,
			projectType: this.detectProjectType(businessLine, solutionFiles),
			technologies,
			confidence,
			solutionFiles,
			markers: Array.from(markers),
		};
	}

	async analyzeDragonWorkspace(workspacePath: string): Promise<DragonSolutionAnalysis | null> {
		const normalizedPath = await this.resolveProjectPath(workspacePath);
		const solutionFiles = await this.findSolutionFiles(normalizedPath);

		if (solutionFiles.length === 0) {
			return null;
		}

		const solutionFile = this.choosePrimarySolution(solutionFiles, normalizedPath);
		const solutionDirectory = path.dirname(solutionFile);
		const solutionContent = await fs.readFile(solutionFile, 'utf-8');
		const startupProject = this.extractSingleTag(solutionContent, 'StartupProject');
		const projectEntries = this.extractProjects(solutionContent);

		const projects: DragonSolutionProject[] = [];
		const siblingSolutionsMap = new Map<string, DragonSiblingSolution>();

		for (const projectEntry of projectEntries) {
			const absPath = path.resolve(solutionDirectory, projectEntry.relativePath);
			const projectDetails = await this.parseProjectFile(absPath);
			const project: DragonSolutionProject = {
				guid: projectEntry.guid,
				relativePath: projectEntry.relativePath,
				absPath,
				isAvailable: projectEntry.isAvailable,
				kind: this.classifyProjectKind(projectEntry.relativePath),
				outputType: projectDetails.outputType,
				startupObject: projectDetails.startupObject,
				assemblyName: projectDetails.assemblyName,
				appReferences: projectDetails.appReferences,
				projectReferences: projectDetails.projectReferences,
			};

			projects.push(project);

			for (const appReference of project.appReferences) {
				const solutionName = appReference.replace(/\.app$/i, '');
				const siblingFolder = path.resolve(solutionDirectory, '..', solutionName);
				const siblingSolutionPath = path.join(siblingFolder, `${solutionName}.vfpsln`);
				const businessLogicPath = path.join(siblingFolder, 'Organic.BusinessLogic');

				siblingSolutionsMap.set(solutionName, {
					name: solutionName,
					role: this.classifySiblingRole(solutionName),
					solutionPath: siblingSolutionPath,
					businessLogicPath,
					exists: await fs.pathExists(siblingSolutionPath),
				});
			}
		}

		const relatedBusinessLogicPaths = new Set<string>();
		for (const project of projects) {
			if (project.kind === 'business-logic') {
				relatedBusinessLogicPaths.add(path.dirname(project.absPath));
			}
		}

		for (const sibling of siblingSolutionsMap.values()) {
			if (await fs.pathExists(sibling.businessLogicPath)) {
				relatedBusinessLogicPaths.add(sibling.businessLogicPath);
			}
		}

		return {
			workspacePath: normalizedPath,
			solutionFile,
			startupProject: startupProject || undefined,
			projects,
			siblingSolutions: Array.from(siblingSolutionsMap.values()),
			relatedBusinessLogicPaths: Array.from(relatedBusinessLogicPaths),
			notes: [
				'Los archivos .prg con prefijo din_ dentro de generados u Organic.Generated no deben modificarse.',
				'Organic.BusinessLogic es la carpeta principal para buscar reglas de negocio en cada solución.',
				'Las referencias AppReference modelan dependencias hacia soluciones hermanas al mismo nivel del workspace base.',
			],
		};
	}

	async detectTechnologies(projectPath: string): Promise<string[]> {
		const technologies = new Set<string>();
		const packageJsonPath = path.join(projectPath, 'package.json');

		if (fs.existsSync(packageJsonPath)) {
			try {
				const packageJson = await fs.readJSON(packageJsonPath);
				const allDependencies = {
					...packageJson.dependencies,
					...packageJson.devDependencies,
				};

				const techMap: Record<string, string> = {
					express: 'Express.js',
					typescript: 'TypeScript',
					jest: 'Jest',
					winston: 'Winston',
					'@modelcontextprotocol/sdk': 'MCP',
				};

				for (const [dependency, technology] of Object.entries(techMap)) {
					if (Object.prototype.hasOwnProperty.call(allDependencies, dependency)) {
						technologies.add(technology);
					}
				}
			} catch {
				// Ignorar problemas de lectura de package.json.
			}
		}

		if (await this.hasFiles(projectPath, ['**/*.prg', '**/*.vcx', '**/*.scx'])) {
			technologies.add('Visual FoxPro');
		}

		if (await this.hasFiles(projectPath, ['*.vfpsln', '**/*.vfpproj'])) {
			technologies.add('dovfp');
		}

		if (await this.hasFiles(projectPath, ['**/*.dbf'])) {
			technologies.add('DBF');
		}

		if (await this.hasFiles(projectPath, ['**/*.xml'])) {
			technologies.add('XML');
		}

		const configFiles: Record<string, string> = {
			'docker-compose.yml': 'Docker',
			'Dockerfile': 'Docker',
			'tsconfig.json': 'TypeScript',
		};

		for (const [fileName, technology] of Object.entries(configFiles)) {
			if (await fs.pathExists(path.join(projectPath, fileName))) {
				technologies.add(technology);
			}
		}

		return Array.from(technologies);
	}

	detectFromEnvironment(): BusinessLine | null {
		const envBusinessLine = process.env.BUSINESS_LINE;
		if (envBusinessLine === 'dragon2028' || envBusinessLine === 'organic' || envBusinessLine === 'lince') {
			return envBusinessLine;
		}
		return null;
	}

	async loadContextForCopilot(businessLine: BusinessLine): Promise<string> {
		const contextPath = path.join(
			this.knowledgeBasePath,
			businessLine,
			'context',
			`${businessLine}-context.md`
		);

		try {
			if (fs.existsSync(contextPath)) {
				return await fs.readFile(contextPath, 'utf-8');
			}
		} catch (error) {
			console.warn(`Could not load context for ${businessLine}: ${error}`);
		}

		return this.getDefaultContext(businessLine);
	}

	async analyzeSourceRepository(businessLine: BusinessLine): Promise<{
		patterns: string[];
		styles: {
			namingConventions: string[];
			commentStyles: string[];
			indentationStyle: string;
			functionStructure: string;
		};
		architectures: string[];
		sourceFiles: {
			totalFiles: number;
			fileTypes: Record<string, number>;
			directories: string[];
			lastModified: Date;
		};
	}> {
		const sourceRepoPath = path.join(this.knowledgeBasePath, businessLine, 'source-repository');

		if (!fs.existsSync(sourceRepoPath)) {
			return {
				patterns: [],
				styles: {
					namingConventions: [],
					commentStyles: [],
					indentationStyle: 'unknown',
					functionStructure: 'unknown',
				},
				architectures: [],
				sourceFiles: {
					totalFiles: 0,
					fileTypes: {},
					directories: [],
					lastModified: new Date(0),
				},
			};
		}

		return {
			patterns: await this.extractCodePatterns(sourceRepoPath),
			styles: {
				namingConventions: [],
				commentStyles: [],
				indentationStyle: 'tabs',
				functionStructure: 'foxpro-class-methods',
			},
			architectures: await this.extractArchitectures(sourceRepoPath),
			sourceFiles: await this.inventorySourceFiles(sourceRepoPath),
		};
	}

	addDetectionRule(rule: DetectionRule): void {
		this.detectionRules.push(rule);
	}

	getDetectionRules(): DetectionRule[] {
		return [...this.detectionRules];
	}

	private async resolveProjectPath(projectPath: string): Promise<string> {
		if (!(await fs.pathExists(projectPath))) {
			throw new Error(`Project path does not exist: ${projectPath}`);
		}

		const stats = await fs.stat(projectPath);
		return stats.isDirectory() ? projectPath : path.dirname(projectPath);
	}

	private async evaluateRule(rule: DetectionRule, projectPath: string): Promise<number> {
		let score = 0;

		if (rule.patterns.files && (await this.hasFiles(projectPath, rule.patterns.files))) {
			score += rule.weight * 0.45;
		}

		if (rule.patterns.directories && (await this.hasDirectories(projectPath, rule.patterns.directories))) {
			score += rule.weight * 0.35;
		}

		if (rule.patterns.content) {
			const contentScore = await this.checkFileContent(projectPath, rule.patterns.content);
			score += contentScore * rule.weight * 0.2;
		}

		return score;
	}

	private async hasFiles(projectPath: string, patterns: string[]): Promise<boolean> {
		for (const filePattern of patterns) {
			const matches = await glob(filePattern, {
				cwd: projectPath,
				nodir: true,
				windowsPathsNoEscape: true,
			});
			if (matches.length > 0) {
				return true;
			}
		}

		return false;
	}

	private async hasDirectories(projectPath: string, directoryNames: string[]): Promise<boolean> {
		for (const directoryName of directoryNames) {
			const matches = await glob(`**/${directoryName}`, {
				cwd: projectPath,
				nodir: false,
				windowsPathsNoEscape: true,
			});
			if (matches.length > 0) {
				return true;
			}
		}

		return false;
	}

	private async checkFileContent(projectPath: string, searchTerms: string[]): Promise<number> {
		const candidateFiles = await glob('**/*.{md,txt,json,ts,js,prg,vfpsln,vfpproj,xml}', {
			cwd: projectPath,
			absolute: true,
			nodir: true,
			windowsPathsNoEscape: true,
		});
		const sample = candidateFiles.slice(0, 20);
		let score = 0;

		for (const filePath of sample) {
			try {
				const content = (await fs.readFile(filePath, 'utf-8')).toLowerCase();
				for (const searchTerm of searchTerms) {
					if (content.includes(searchTerm.toLowerCase())) {
						score += 0.08;
					}
				}
			} catch {
				// Ignorar archivos no legibles.
			}
		}

		return Math.min(score, 1);
	}

	private async findSolutionFiles(projectPath: string): Promise<string[]> {
		const rootMatches = await glob('*.vfpsln', {
			cwd: projectPath,
			absolute: true,
			nodir: true,
			windowsPathsNoEscape: true,
		});

		if (rootMatches.length > 0) {
			return rootMatches;
		}

		return glob('**/*.vfpsln', {
			cwd: projectPath,
			absolute: true,
			nodir: true,
			windowsPathsNoEscape: true,
		});
	}

	private choosePrimarySolution(solutionFiles: string[], projectPath: string): string {
		const preferred = solutionFiles.find((solutionFile) => path.dirname(solutionFile) === projectPath);
		return preferred || solutionFiles[0];
	}

	private extractProjects(content: string): Array<{ guid?: string; relativePath: string; isAvailable: boolean }> {
		const projectMatches = Array.from(
			content.matchAll(
				/<Project(?:\s+Guid="([^"]+)")?[^>]*>\s*<RelativePath>([^<]+)<\/RelativePath>\s*<IsAvailable>([^<]+)<\/IsAvailable>/gms
			)
		);

		return projectMatches.map((match) => ({
			guid: match[1] || undefined,
			relativePath: match[2].trim(),
			isAvailable: match[3].trim().toLowerCase() === 'true',
		}));
	}

	private async parseProjectFile(filePath: string): Promise<{
		outputType?: string;
		startupObject?: string;
		assemblyName?: string;
		projectReferences: string[];
		appReferences: string[];
	}> {
		if (!(await fs.pathExists(filePath))) {
			return {
				projectReferences: [],
				appReferences: [],
			};
		}

		const content = await fs.readFile(filePath, 'utf-8');
		return {
			outputType: this.extractSingleTag(content, 'OutputType') || undefined,
			startupObject: this.extractSingleTag(content, 'StartupObject') || undefined,
			assemblyName: this.extractSingleTag(content, 'AssemblyName') || undefined,
			projectReferences: Array.from(content.matchAll(/<ProjectReference\s+Include="([^"]+)"\s*\/?/g)).map((match) => match[1]),
			appReferences: Array.from(content.matchAll(/<AppReference\s+Include="([^"]+)"\s*\/?/g)).map((match) => match[1]),
		};
	}

	private extractSingleTag(content: string, tagName: string): string {
		const match = content.match(new RegExp(`<${tagName}>([^<]+)</${tagName}>`, 'i'));
		return match?.[1]?.trim() || '';
	}

	private classifyProjectKind(relativePath: string): DragonSolutionProject['kind'] {
		const normalizedPath = relativePath.replace(/\\/g, '/').toLowerCase();
		if (normalizedPath.includes('organic.generated')) {
			return 'generated';
		}
		if (normalizedPath.includes('organic.hooks')) {
			return 'hooks';
		}
		if (normalizedPath.includes('organic.businesslogic')) {
			return 'business-logic';
		}
		if (normalizedPath.includes('organic.tests')) {
			return 'tests';
		}
		if (normalizedPath.includes('organic.mocks')) {
			return 'mocks';
		}
		return 'other';
	}

	private classifySiblingRole(solutionName: string): string {
		switch (solutionName) {
			case 'Organic.Core':
				return 'Servicios base y soporte común';
			case 'Organic.Drawing':
				return 'Interfaz y controladores';
			case 'Organic.Generator':
				return 'Generación de código';
			case 'Organic.Feline':
				return 'Reglas de negocio base';
			case 'Organic.Dragonfish':
				return 'Producto final Dragonfish';
			case 'Organic.ZL':
				return 'Producto final ZL';
			default:
				return 'Solución relacionada';
		}
	}

	private pickWinner(scores: Record<BusinessLine, number>): BusinessLine {
		const sorted = Object.entries(scores)
			.sort((a, b) => b[1] - a[1])
			.map(([businessLine]) => businessLine as BusinessLine);

		return sorted[0] || 'dragon2028';
	}

	private calculateConfidence(scores: Record<BusinessLine, number>, winner: BusinessLine): number {
		const winnerScore = scores[winner];
		const total = Object.values(scores).reduce((sum, score) => sum + score, 0);
		if (winnerScore <= 0 || total <= 0) {
			return 0.2;
		}

		return Math.min(Math.max(winnerScore / total, 0.2), 0.99);
	}

	private detectProjectType(businessLine: BusinessLine, solutionFiles: string[]): string | undefined {
		if (businessLine === 'dragon2028' && solutionFiles.length > 0) {
			return 'dragon2028-solution';
		}

		if (businessLine === 'organic') {
			return 'organic-monolith';
		}

		if (businessLine === 'lince') {
			return 'lince-project';
		}

		return undefined;
	}

	private async extractCodePatterns(sourceRepoPath: string): Promise<string[]> {
		const patterns: string[] = [];
		const foxProFiles = await glob('**/*.{prg,vcx,scx}', {
			cwd: sourceRepoPath,
			windowsPathsNoEscape: true,
		});

		for (const file of foxProFiles) {
			const filePath = path.join(sourceRepoPath, file);
			try {
				const content = await fs.readFile(filePath, 'utf-8');
				const lowerContent = content.toLowerCase();

				if (lowerContent.includes('define class')) {
					patterns.push('CLASS_DEFINITION');
				}
				if (lowerContent.includes('dodefault()')) {
					patterns.push('DODEFAULT_USAGE');
				}
				if (lowerContent.includes('note ')) {
					patterns.push('NOTE_MULTILINE_COMMENT');
				}
				if (lowerContent.includes('this.') || lowerContent.includes('with this')) {
					patterns.push('ENTITY_PROPERTY_USAGE');
				}
				if (lowerContent.includes('din_')) {
					patterns.push('GENERATED_CODE_BOUNDARY');
				}
			} catch {
				// Ignorar archivos con problemas de lectura.
			}
		}

		return [...new Set(patterns)];
	}

	private async extractArchitectures(sourceRepoPath: string): Promise<string[]> {
		const subdirectories = await this.getSubdirectories(sourceRepoPath);
		const architectures: string[] = [];

		if (subdirectories.includes('classes')) {
			architectures.push('class-based');
		}
		if (subdirectories.includes('templates')) {
			architectures.push('template-driven');
		}
		if (subdirectories.includes('architecture')) {
			architectures.push('documented-architecture');
		}

		return architectures;
	}

	private async inventorySourceFiles(sourceRepoPath: string): Promise<{
		totalFiles: number;
		fileTypes: Record<string, number>;
		directories: string[];
		lastModified: Date;
	}> {
		const inventory = {
			totalFiles: 0,
			fileTypes: {} as Record<string, number>,
			directories: [] as string[],
			lastModified: new Date(0),
		};

		const allFiles = await glob('**/*', {
			cwd: sourceRepoPath,
			nodir: true,
			windowsPathsNoEscape: true,
		});
		inventory.totalFiles = allFiles.length;

		for (const file of allFiles) {
			const ext = path.extname(file).toLowerCase() || '<none>';
			inventory.fileTypes[ext] = (inventory.fileTypes[ext] || 0) + 1;
		}

		inventory.directories = await this.getSubdirectories(sourceRepoPath);
		return inventory;
	}

	private async getSubdirectories(dirPath: string): Promise<string[]> {
		const items = await fs.readdir(dirPath, { withFileTypes: true });
		return items.filter((item) => item.isDirectory()).map((item) => item.name);
	}

	private getDefaultContext(businessLine: BusinessLine): string {
		switch (businessLine) {
			case 'dragon2028':
				return '# Contexto Dragon2028 por defecto\nPriorizar soluciones dovfp, análisis de .vfpsln/.vfpproj, reglas FoxPro y separación modular Core/Drawing/Generator/Feline/Producto.';
			case 'organic':
					return '# Contexto Organic por defecto\nPriorizar el monolito FoxPro con Nucleo, Dibujante, Generadores, Felino y productos finales, sin modificar archivos .prg con prefijo din_ dentro de generados u Organic.Generated.';
			default:
				return '# Contexto Lince por defecto\nUsar el conocimiento específico de Lince cuando el workspace lo requiera.';
		}
	}
}