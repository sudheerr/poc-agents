/**
 * Shared types for the multi-agent pipeline
 */

export interface FileChange {
  path: string;
  operation: 'create' | 'modify' | 'delete';
  content?: string;
  reason: string;
}

export interface TechnicalSpec {
  featureDescription: string;
  backendChanges: {
    entities?: string[];
    controllers?: string[];
    services?: string[];
    repositories?: string[];
    dtos?: string[];
  };
  frontendChanges: {
    components?: string[];
    hooks?: string[];
    types?: string[];
    api?: string[];
  };
  databaseChanges?: {
    newFields?: string[];
    newTables?: string[];
  };
  apiChanges?: {
    newEndpoints?: string[];
    modifiedEndpoints?: string[];
  };
}

export interface QAReport {
  backendTestsPass: boolean;
  frontendTypecheckPass: boolean;
  backendTestOutput?: string;
  frontendTypecheckOutput?: string;
  issues: string[];
  recommendations: string[];
}

export interface PipelineContext {
  featureRequest: string;
  targetAppPath: string;
  spec?: TechnicalSpec;
  backendChanges?: FileChange[];
  frontendChanges?: FileChange[];
  qaReport?: QAReport;
  prDescription?: string;
}

export interface AgentResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}
