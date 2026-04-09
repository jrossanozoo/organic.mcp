import * as path from 'path';
import { ProtectedFileAssessment } from '../types';

export const PROTECTED_FOXPRO_FILE_PATTERNS = [
	'**/generados/din_*.prg',
	'**/Organic.Generated/**/din_*.prg',
	'din_*.prg',
];

export const PROTECTED_FOXPRO_RULE_SUMMARY =
	'No editar archivos .prg con prefijo din_ ubicados en generados o Organic.Generated. Ante duda, tratar cualquier din_*.prg como codigo generado no editable.';

export const PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES = [
	'Organic.BusinessLogic',
	'Organic.Hooks',
	'clases ent_*.prg especializadas',
	'definiciones ADN/XML/DBF que regeneran el codigo',
];

export function assessProtectedFileTarget(targetPath?: string): ProtectedFileAssessment {
	const trimmedTargetPath = targetPath?.trim();

	if (!trimmedTargetPath) {
		return {
			targetPath,
			normalizedTargetPath: undefined,
			isProtected: false,
			confidence: 'none',
			matchedRules: [],
			reason: 'No se informo una ruta objetivo para evaluar proteccion de archivos.',
			recommendedEditableLocations: [...PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES],
		};
	}

	const normalizedTargetPath = trimmedTargetPath.replace(/\\/g, '/');
	const lowerPath = normalizedTargetPath.toLowerCase();
	const baseName = path.posix.basename(lowerPath);
	const segments = lowerPath.split('/').filter(Boolean);
	const matchesDinPrg = /^din_[^/]+\.prg$/.test(baseName);
	const isInGeneradosFolder = segments.includes('generados');
	const isInOrganicGenerated = lowerPath.includes('/organic.generated/') || lowerPath.startsWith('organic.generated/');
	const matchedRules: string[] = [];

	if (matchesDinPrg) {
		matchedRules.push('basename:din_*.prg');
	}
	if (isInGeneradosFolder) {
		matchedRules.push('folder:generados');
	}
	if (isInOrganicGenerated) {
		matchedRules.push('project:Organic.Generated');
	}

	if (matchesDinPrg && (isInGeneradosFolder || isInOrganicGenerated)) {
		return {
			targetPath: trimmedTargetPath,
			normalizedTargetPath,
			isProtected: true,
			confidence: 'high',
			matchedRules,
			reason:
				'La ruta apunta a un archivo generado protegido: .prg con prefijo din_ dentro de generados u Organic.Generated. No debe editarse ni proponerse como destino de implementacion.',
			recommendedEditableLocations: [...PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES],
		};
	}

	if (matchesDinPrg) {
		return {
			targetPath: trimmedTargetPath,
			normalizedTargetPath,
			isProtected: true,
			confidence: 'medium',
			matchedRules,
			reason:
				'El nombre del archivo coincide con la convencion generada din_*.prg. Debe tratarse como no editable salvo verificacion explicita en contra.',
			recommendedEditableLocations: [...PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES],
		};
	}

	return {
		targetPath: trimmedTargetPath,
		normalizedTargetPath,
		isProtected: false,
		confidence: 'none',
		matchedRules,
		reason: 'La ruta no coincide con la convencion de archivos generados protegidos.',
		recommendedEditableLocations: [...PROTECTED_FOXPRO_EDITABLE_ALTERNATIVES],
	};
}