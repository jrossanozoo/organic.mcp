/**
 * Tipos principales para el servidor MCP de conocimiento Organic/Dragon2028/Lince
 */

export const BUSINESS_LINES = ['dragon2028', 'organic', 'lince'] as const;

export type BusinessLine = typeof BUSINESS_LINES[number];

export type PromptType =
  | 'architecture'
  | 'debugging'
  | 'testing'
  | 'security'
  | 'performance'
  | 'test-generation'
  | 'lambda-generation'
  | 'workspace-analysis'
  | 'implementation'
  | 'migration'
  | 'business-rules';

export interface ProjectContext {
  businessLine: BusinessLine;
  projectPath: string;
  projectType?: string;
  technologies: string[];
  confidence: number;
  solutionFiles?: string[];
  markers?: string[];
}

export interface KnowledgeItem {
  id: string;
  title: string;
  description: string;
  category: string;
  businessLine: BusinessLine;
  tags: string[];
  content: string;
  examples?: CodeExample[];
  relatedItems?: string[];
  lastUpdated: Date;
  version: string;
}

export interface CodeExample {
  language: string;
  title: string;
  code: string;
  description?: string;
}

export interface ContextPrompt {
  businessLine: BusinessLine;
  prompt: string;
  variables?: Record<string, string>;
  includedKnowledge: string[];
}

export interface SearchResult {
  items: KnowledgeItem[];
  totalCount: number;
  searchTerms: string[];
  businessLine: BusinessLine;
}

export interface TestGenerationRequest {
  testName: string;
  testFileName: string;
  businessLine: BusinessLine;
  technology: string;
  testType: 'unit' | 'integration' | 'e2e';
  framework?: string;
  targetFile?: string;
}

export interface LambdaGenerationRequest {
  functionName: string;
  parameters: LambdaParameter[];
  formula: string;
  businessLine: BusinessLine;
  runtime: 'nodejs' | 'python' | 'java' | 'csharp';
  returnType?: string;
  description?: string;
}

export interface LambdaParameter {
  name: string;
  type: string;
  required: boolean;
  description?: string;
  defaultValue?: any;
}

export interface GeneratedContent {
  fileName: string;
  content: string;
  language: string;
  dependencies?: string[];
  instructions?: string[];
}

export interface ProtectedFileAssessment {
  targetPath?: string;
  normalizedTargetPath?: string;
  isProtected: boolean;
  confidence: 'high' | 'medium' | 'none';
  matchedRules: string[];
  reason: string;
  recommendedEditableLocations: string[];
}

export interface PersistentEntityAttributeRequest {
  businessLine: BusinessLine;
  workspacePath: string;
  entityName: string;
  attributeName: string;
  attributeType: string;
  domainName?: string;
  columnName?: string;
  description?: string;
  purpose?: string;
  visibleInForm?: boolean;
  applyChanges?: boolean;
}

export interface PersistentAttributeAltaDecision {
  value: boolean;
  confidence: 'high' | 'medium' | 'low';
  rationale: string[];
}

export interface PersistentEntityDefinitionMatch {
  entityName: string;
  entityType?: string;
  tableName?: string;
  filePath: string;
  sourceKind: 'xml' | 'dbf';
  attributeCount?: number;
  attributeExists?: boolean;
}

export interface PersistentAttributeFileChange {
  filePath: string;
  entityNames: string[];
  status: 'updated' | 'already-present' | 'analyzed-only' | 'skipped';
  reason: string;
}

export interface PersistentEntityAttributeResult {
  request: PersistentEntityAttributeRequest;
  altaDecision: PersistentAttributeAltaDecision;
  xmlDefinitionFound: boolean;
  xmlDefinitionCandidates: string[];
  dbfDefinitionCandidates: string[];
  primaryEntities: PersistentEntityDefinitionMatch[];
  impactedEntities: PersistentEntityDefinitionMatch[];
  persistenceTable?: string;
  requiresManualDbfChange: boolean;
  analysis: string[];
  fileChanges: PersistentAttributeFileChange[];
}

export interface FoxProTestGroupRequest {
  testGroupName: string;
  testDirectory: string;
  businessLine: BusinessLine;
  description?: string;
}

export interface FoxProTestMethodRequest {
  testFileName: string;
  methodName: string;
  testDirectory: string;
  businessLine: BusinessLine;
  description?: string;
}

export interface DetectionRule {
  name: string;
  businessLine: BusinessLine;
  patterns: {
    files?: string[];
    directories?: string[];
    content?: string[];
    packageNames?: string[];
  };
  weight: number;
}

export interface MCPConfig {
  server: {
    name: string;
    version: string;
    port: number;
  };
  knowledge: {
    basePath: string;
    indexingEnabled: boolean;
    cacheTimeout: number;
  };
  detection: {
    rules: DetectionRule[];
    defaultBusinessLine: BusinessLine;
  };
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error';
    file?: string;
  };
}

export interface ToolRequest {
  name: string;
  arguments: Record<string, any>;
}

export interface ToolResponse {
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}

export interface ResourceInfo {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface PromptInfo {
  name: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

export interface DragonSolutionProject {
  guid?: string;
  relativePath: string;
  absPath: string;
  isAvailable: boolean;
  kind: 'generated' | 'hooks' | 'business-logic' | 'tests' | 'mocks' | 'other';
  outputType?: string;
  startupObject?: string;
  assemblyName?: string;
  appReferences: string[];
  projectReferences: string[];
}

export interface DragonSiblingSolution {
  name: string;
  role: string;
  solutionPath: string;
  businessLogicPath: string;
  exists: boolean;
}

export interface DragonSolutionAnalysis {
  workspacePath: string;
  solutionFile: string;
  startupProject?: string;
  projects: DragonSolutionProject[];
  siblingSolutions: DragonSiblingSolution[];
  relatedBusinessLogicPaths: string[];
  notes: string[];
}
