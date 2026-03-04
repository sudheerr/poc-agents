/**
 * Analyst Agent - Analyzes codebase and generates technical specification
 */

import { AgentWrapper } from '../tools/agent-wrapper';
import { READ_FILE_TOOL, LIST_FILES_TOOL } from '../types/tools';
import { TechnicalSpec, AgentResult } from '../types/pipeline';

const ANALYST_SYSTEM_PROMPT = `You are a technical analyst for a full-stack application.

Your task is to analyze the existing codebase and create a detailed technical specification for implementing a new feature.

The application stack:
- Backend: Spring Boot 3.4, Java 21, JPA, H2 database, Lombok
- Frontend: React 19, Vite, Tailwind v4, TypeScript
- API: RESTful endpoints at /api/*

Your specification should include:
1. What backend changes are needed (entities, controllers, services, repositories, DTOs)
2. What frontend changes are needed (components, hooks, types, API calls)
3. Database schema changes if any
4. API endpoint changes (new or modified)

Output your analysis as a JSON object matching the TechnicalSpec interface:
{
  "featureDescription": "...",
  "backendChanges": {
    "entities": ["Entity names that need to be created or modified"],
    "controllers": ["Controller names"],
    "services": ["Service names"],
    "repositories": ["Repository names"],
    "dtos": ["DTO names"]
  },
  "frontendChanges": {
    "components": ["Component names"],
    "hooks": ["Hook names"],
    "types": ["Type definitions"],
    "api": ["API client methods"]
  },
  "databaseChanges": {
    "newFields": ["field descriptions"],
    "newTables": ["table names"]
  },
  "apiChanges": {
    "newEndpoints": ["endpoint descriptions"],
    "modifiedEndpoints": ["endpoint descriptions"]
  }
}

Use the read_file and list_files tools to explore the codebase. Start by examining the project structure, then look at existing entities, controllers, and components to understand the patterns.`;

export class AnalystAgent {
  constructor(private agentWrapper: AgentWrapper) {}

  async analyze(featureRequest: string): Promise<AgentResult<TechnicalSpec>> {
    console.log('🔍 Analyst: Analyzing codebase...');

    const userPrompt = `Feature Request: ${featureRequest}

Please analyze the codebase and create a technical specification for implementing this feature.

Steps:
1. Explore the project structure to understand the layout
2. Examine existing backend code (entities, controllers, services)
3. Examine existing frontend code (components, hooks, API calls)
4. Create a comprehensive technical specification

End your response with a JSON block containing the TechnicalSpec.`;

    try {
      const { response } = await this.agentWrapper.runAgent(
        ANALYST_SYSTEM_PROMPT,
        userPrompt,
        [READ_FILE_TOOL, LIST_FILES_TOOL],
        'claude-sonnet-4-20250514'
      );

      // Extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON specification found in analyst response');
      }

      const spec: TechnicalSpec = JSON.parse(jsonMatch[0]);
      console.log('✓ Analyst: Specification created');

      return { success: true, data: spec };
    } catch (error) {
      console.error('✗ Analyst failed:', (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }
}
