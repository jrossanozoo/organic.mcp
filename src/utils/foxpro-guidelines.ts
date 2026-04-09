import { BusinessLine } from '../types';
import { assessProtectedFileTarget } from './foxpro-file-protection';

export interface FoxProGuidelineIssue {
	rule: string;
	severity: 'error' | 'warning';
	message: string;
	line?: number;
}

export interface FoxProValidationOptions {
	businessLine?: BusinessLine;
	requireNote?: boolean;
	fileName?: string;
	targetPath?: string;
}

export interface FoxProValidationResult {
	businessLine: BusinessLine;
	score: number;
	metrics: {
		methodCount: number;
		maxMethodLines: number;
		maxIndentationDepth: number;
		usesTabsOnly: boolean;
	};
	passedChecks: string[];
	issues: FoxProGuidelineIssue[];
	warnings: FoxProGuidelineIssue[];
}

type MethodBlock = {
	name: string;
	startLine: number;
	endLine: number;
	returnType?: string;
	parameterNames: string[];
	bodyLines: string[];
	noteLine?: number;
	declaredLocals: Set<string>;
};

export class FoxProGuidelinesValidator {
	validate(code: string, options: FoxProValidationOptions = {}): FoxProValidationResult {
		const businessLine = options.businessLine || 'dragon2028';
		const normalizedCode = code.replace(/\r\n/g, '\n');
		const lines = normalizedCode.split('\n');
		const issues: FoxProGuidelineIssue[] = [];
		const warnings: FoxProGuidelineIssue[] = [];
		const passedChecks: string[] = [];
		const methods = this.extractMethods(lines);
		const classProperties = this.extractClassProperties(lines);
		const referencedProperties = this.extractReferencedProperties(lines);
		const targetAssessment = assessProtectedFileTarget(options.targetPath || options.fileName);

		if (targetAssessment.isProtected) {
			issues.push({
				rule: 'generated-files',
				severity: 'error',
				message: targetAssessment.reason,
			});
		}

		this.validateIndentation(lines, issues, passedChecks);
		this.validateUnsupportedLanguageFeatures(lines, issues, passedChecks);
		this.validateMethods(methods, options, issues, warnings, passedChecks);
		this.validatePropertyDeclarations(classProperties, referencedProperties, warnings, passedChecks);

		const score = this.calculateScore(issues, warnings);
		const maxMethodLines = methods.reduce((max, method) => Math.max(max, method.endLine - method.startLine + 1), 0);
		const maxIndentationDepth = methods.reduce(
			(max, method) => Math.max(max, this.calculateIndentationDepth(method.bodyLines)),
			0
		);

		return {
			businessLine,
			score,
			metrics: {
				methodCount: methods.length,
				maxMethodLines,
				maxIndentationDepth,
				usesTabsOnly: !lines.some((line) => /^ +\S/.test(line)),
			},
			passedChecks,
			issues,
			warnings,
		};
	}

	private validateIndentation(
		lines: string[],
		issues: FoxProGuidelineIssue[],
		passedChecks: string[]
	): void {
		const linesWithSpaces = lines
			.map((line, index) => ({ line, lineNumber: index + 1 }))
			.filter(({ line }) => /^ +\S/.test(line));

		if (linesWithSpaces.length > 0) {
			for (const line of linesWithSpaces.slice(0, 5)) {
				issues.push({
					rule: 'tab-indentation',
					severity: 'error',
					message: 'La indentación debe hacerse con tabuladores y no con espacios.',
					line: line.lineNumber,
				});
			}
			return;
		}

		passedChecks.push('Indentación con tabuladores sin líneas detectadas con espacios al inicio.');
	}

	private validateUnsupportedLanguageFeatures(
		lines: string[],
		issues: FoxProGuidelineIssue[],
		passedChecks: string[]
	): void {
		const lambdaLine = lines.findIndex((line) => /=>|\bfunction\s*\(/i.test(line));
		if (lambdaLine >= 0) {
			issues.push({
				rule: 'no-lambda',
				severity: 'error',
				message: 'Visual FoxPro no soporta lambdas. Usar funciones, procedimientos o métodos nombrados.',
				line: lambdaLine + 1,
			});
		} else {
			passedChecks.push('No se detectaron lambdas ni sintaxis equivalente no soportada.');
		}

		const chainingLine = lines.findIndex((line) => /\)\s*\.[A-Za-z_][A-Za-z0-9_]*\s*\(/.test(line));
		if (chainingLine >= 0) {
			issues.push({
				rule: 'no-method-chaining',
				severity: 'error',
				message: 'No usar encadenamiento de métodos; separar la lógica en variables o llamadas intermedias.',
				line: chainingLine + 1,
			});
		} else {
			passedChecks.push('No se detectó encadenamiento de métodos.');
		}
	}

	private validateMethods(
		methods: MethodBlock[],
		options: FoxProValidationOptions,
		issues: FoxProGuidelineIssue[],
		warnings: FoxProGuidelineIssue[],
		passedChecks: string[]
	): void {
		for (const method of methods) {
			if (!method.returnType) {
				issues.push({
					rule: 'return-type',
					severity: 'error',
					message: `El método ${method.name} debe declarar tipo de retorno.`,
					line: method.startLine,
				});
			}

			const methodLength = method.endLine - method.startLine + 1;
			if (methodLength > 50) {
				issues.push({
					rule: 'max-method-lines',
					severity: 'error',
					message: `El método ${method.name} supera el máximo de 50 líneas (${methodLength}).`,
					line: method.startLine,
				});
			}

			const indentationDepth = this.calculateIndentationDepth(method.bodyLines);
			if (indentationDepth > 3) {
				issues.push({
					rule: 'max-indentation-depth',
					severity: 'error',
					message: `El método ${method.name} excede el máximo de 3 niveles de indentación estructural.`,
					line: method.startLine,
				});
			}

			if (options.requireNote && !method.noteLine) {
				warnings.push({
					rule: 'note-comment',
					severity: 'warning',
					message: `El método ${method.name} debería incluir NOTE como primera línea luego de la firma.`,
					line: method.startLine,
				});
			}

			for (const parameterName of method.parameterNames) {
				if (!/^t[cldonxv][A-Za-z0-9_]*$/i.test(parameterName)) {
					issues.push({
						rule: 'parameter-prefix',
						severity: 'error',
						message: `El parámetro ${parameterName} no cumple la nomenclatura t + tipo.`,
						line: method.startLine,
					});
				}
			}

			for (const localName of method.declaredLocals) {
				if (localName.toLowerCase() === 'this') {
					continue;
				}
				if (!/^l[cldonxv][A-Za-z0-9_]*$/i.test(localName)) {
					issues.push({
						rule: 'local-prefix',
						severity: 'error',
						message: `La variable local ${localName} no cumple la nomenclatura l + tipo.`,
						line: method.startLine,
					});
				}
			}

			const undeclaredVariables = this.findUndeclaredVariables(method);
			for (const variableInfo of undeclaredVariables) {
				issues.push({
					rule: 'local-declaration',
					severity: 'error',
					message: `La variable ${variableInfo.name} debe declararse al menos como local/private.`,
					line: variableInfo.line,
				});
			}

			const conditionalWarnings = this.findComplexIfs(method.bodyLines, method.startLine);
			warnings.push(...conditionalWarnings);

			const invalidIdentifier = this.findIdentifierWithSpecialChars(method);
			if (invalidIdentifier) {
				issues.push({
					rule: 'ascii-identifiers',
					severity: 'error',
					message: `El identificador ${invalidIdentifier.identifier} contiene caracteres dependientes del idioma.`,
					line: invalidIdentifier.line,
				});
			}

			this.validateReturnVariable(method, issues);
		}

		if (methods.length > 0) {
			passedChecks.push(`Se analizaron ${methods.length} métodos/procedimientos FoxPro.`);
		}
	}

	private validatePropertyDeclarations(
		classProperties: Set<string>,
		referencedProperties: Array<{ name: string; line: number }>,
		warnings: FoxProGuidelineIssue[],
		passedChecks: string[]
	): void {
		const missingProperties = referencedProperties.filter(
			(reference) => !classProperties.has(reference.name.toLowerCase())
		);

		for (const property of missingProperties.slice(0, 10)) {
			warnings.push({
				rule: 'declared-properties',
				severity: 'warning',
				message: `La propiedad ${property.name} debería declararse en el cuerpo de la clase.`,
				line: property.line,
			});
		}

		if (missingProperties.length === 0 && referencedProperties.length > 0) {
			passedChecks.push('Las propiedades referenciadas encontradas en la clase tienen declaración visible en el cuerpo de la clase.');
		}
	}

	private extractMethods(lines: string[]): MethodBlock[] {
		const methods: MethodBlock[] = [];
		for (let index = 0; index < lines.length; index += 1) {
			const signatureMatch = lines[index].match(/^\s*(function|procedure)\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)\s*(?:as\s+([A-Za-z0-9_]+))?/i);
			if (!signatureMatch) {
				continue;
			}

			const endPattern = signatureMatch[1].toLowerCase() === 'procedure' ? /^\s*endproc/i : /^\s*endfunc/i;
			let endIndex = index;
			while (endIndex < lines.length && !endPattern.test(lines[endIndex])) {
				endIndex += 1;
			}

			const bodyLines = lines.slice(index + 1, endIndex);
			const nextMeaningfulLine = bodyLines.findIndex((line) => line.trim().length > 0);
			const noteLine = nextMeaningfulLine >= 0 && /^\s*note\b/i.test(bodyLines[nextMeaningfulLine])
				? index + nextMeaningfulLine + 2
				: undefined;

			methods.push({
				name: signatureMatch[2],
				startLine: index + 1,
				endLine: Math.min(endIndex + 1, lines.length),
				returnType: signatureMatch[4],
				parameterNames: this.extractNames(signatureMatch[3]),
				bodyLines,
				noteLine,
				declaredLocals: this.extractDeclaredLocals(bodyLines),
			});

			index = endIndex;
		}

		return methods;
	}

	private extractNames(parameterSection: string): string[] {
		return parameterSection
			.split(',')
			.map((parameter) => parameter.trim())
			.filter(Boolean)
			.map((parameter) => parameter.match(/^@?([A-Za-z0-9_]+)/)?.[1] || parameter)
			.filter(Boolean);
	}

	private extractDeclaredLocals(bodyLines: string[]): Set<string> {
		const declared = new Set<string>();
		for (const line of bodyLines) {
			const declarationMatch = line.match(/^\s*(local|private)\s+(.+)$/i);
			if (!declarationMatch) {
				continue;
			}

			const section = declarationMatch[2]
				.replace(/\bas\s+[A-Za-z0-9_]+/gi, '')
				.replace(/=[^,]+/g, '');
			for (const variable of section.split(',')) {
				const name = variable.trim().match(/^([A-Za-z0-9_]+)/)?.[1];
				if (name) {
					declared.add(name);
				}
			}
		}

		return declared;
	}

	private extractClassProperties(lines: string[]): Set<string> {
		const properties = new Set<string>();
		let insideClass = false;
		let beforeFirstMethod = true;

		for (const line of lines) {
			if (/^\s*define\s+class\b/i.test(line)) {
				insideClass = true;
				beforeFirstMethod = true;
				continue;
			}

			if (/^\s*enddefine\b/i.test(line)) {
				insideClass = false;
				continue;
			}

			if (!insideClass) {
				continue;
			}

			if (/^\s*(function|procedure)\b/i.test(line)) {
				beforeFirstMethod = false;
				continue;
			}

			if (!beforeFirstMethod) {
				continue;
			}

			const propertyMatch = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
			if (propertyMatch) {
				properties.add(propertyMatch[1].toLowerCase());
			}
		}

		return properties;
	}

	private extractReferencedProperties(lines: string[]): Array<{ name: string; line: number }> {
		const references: Array<{ name: string; line: number }> = [];
		let insideWithThis = false;

		for (let index = 0; index < lines.length; index += 1) {
			const line = lines[index];
			const trimmed = line.trim();

			if (/^with\s+this\b/i.test(trimmed)) {
				insideWithThis = true;
			}
			if (/^endwith\b/i.test(trimmed)) {
				insideWithThis = false;
			}

			for (const match of line.matchAll(/this\.([A-Za-z_][A-Za-z0-9_]*)(?!\s*\()/gi)) {
				references.push({ name: match[1], line: index + 1 });
			}

			if (insideWithThis) {
				const withMatch = line.match(/^\s*\.([A-Za-z_][A-Za-z0-9_]*)(?!\s*\()/);
				if (withMatch) {
					references.push({ name: withMatch[1], line: index + 1 });
				}
			}
		}

		return references;
	}

	private calculateIndentationDepth(bodyLines: string[]): number {
		let depth = 0;
		let maxDepth = 0;

		for (const line of bodyLines) {
			const trimmed = line.trim().toLowerCase();
			if (!trimmed) {
				continue;
			}

			if (/^(endif|endcase|endfor|next|endscan|endtry|endwith)\b/.test(trimmed)) {
				depth = Math.max(depth - 1, 0);
			}

			if (/^(if\b|do case\b|for\b|scan\b|try\b|with\b)/.test(trimmed)) {
				depth += 1;
				maxDepth = Math.max(maxDepth, depth);
			}
		}

		return maxDepth;
	}

	private findUndeclaredVariables(method: MethodBlock): Array<{ name: string; line: number }> {
		const knownNames = new Set<string>([
			...method.parameterNames.map((name) => name.toLowerCase()),
			...Array.from(method.declaredLocals).map((name) => name.toLowerCase()),
		]);
		const results: Array<{ name: string; line: number }> = [];
		const reserved = new Set([
			'this',
			'dodefault',
			'return',
			'if',
			'else',
			'endif',
			'with',
			'endwith',
			'local',
			'private',
			'do',
			'case',
			'endcase',
		]);

		method.bodyLines.forEach((line, index) => {
			const assignmentMatch = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
			if (!assignmentMatch) {
				return;
			}

			const variableName = assignmentMatch[1];
			const normalized = variableName.toLowerCase();
			if (knownNames.has(normalized) || reserved.has(normalized)) {
				return;
			}

			results.push({
				name: variableName,
				line: method.startLine + index + 1,
			});
		});

		return results;
	}

	private findComplexIfs(bodyLines: string[], startLine: number): FoxProGuidelineIssue[] {
		const warnings: FoxProGuidelineIssue[] = [];
		bodyLines.forEach((line, index) => {
			const trimmed = line.trim();
			if (!/^if\b/i.test(trimmed)) {
				return;
			}

			const operatorCount = (trimmed.match(/\b(and|or)\b/gi) || []).length;
			if (operatorCount >= 3) {
				warnings.push({
					rule: 'complex-if',
					severity: 'warning',
					message: 'Un if con más de 3 condiciones debería refactorizarse a do case / endcase.',
					line: startLine + index + 1,
				});
			}
		});
		return warnings;
	}

	private findIdentifierWithSpecialChars(method: MethodBlock): { identifier: string; line: number } | null {
		const candidates = [method.name, ...method.parameterNames, ...Array.from(method.declaredLocals)];
		const invalid = candidates.find((identifier) => /[^\x00-\x7F]/.test(identifier));
		if (!invalid) {
			return null;
		}

		return {
			identifier: invalid,
			line: method.startLine,
		};
	}

	private validateReturnVariable(method: MethodBlock, issues: FoxProGuidelineIssue[]): void {
		if (!method.returnType || /^void$/i.test(method.returnType)) {
			return;
		}

		const expectedReturnVariable = this.getReturnVariableName(method.returnType);
		if (!expectedReturnVariable) {
			return;
		}

		if (!method.declaredLocals.has(expectedReturnVariable)) {
			issues.push({
				rule: 'return-variable',
				severity: 'error',
				message: `El método ${method.name} debería declarar ${expectedReturnVariable} como variable local de retorno.`,
				line: method.startLine,
			});
		}
	}

	private getReturnVariableName(returnType: string): string | null {
		switch (returnType.toLowerCase()) {
			case 'boolean':
				return 'llRetorno';
			case 'string':
				return 'lcRetorno';
			case 'number':
				return 'lnRetorno';
			case 'object':
				return 'loRetorno';
			case 'date':
				return 'ldRetorno';
			case 'variant':
				return 'lxRetorno';
			default:
				return null;
		}
	}

	private calculateScore(
		issues: FoxProGuidelineIssue[],
		warnings: FoxProGuidelineIssue[]
	): number {
		const issuePenalty = issues.length * 12;
		const warningPenalty = warnings.length * 5;
		return Math.max(0, 100 - issuePenalty - warningPenalty);
	}
}