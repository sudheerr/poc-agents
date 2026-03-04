/**
 * Frontend Agent - Generates React/TypeScript code changes
 */

import { AgentWrapper } from '../tools/agent-wrapper';
import { READ_FILE_TOOL, LIST_FILES_TOOL, WRITE_FILE_TOOL } from '../types/tools';
import { TechnicalSpec, FileChange, AgentResult } from '../types/pipeline';

const FRONTEND_SYSTEM_PROMPT = `You are a senior React/TypeScript developer.

Your task is to implement frontend changes for a React 19 application based on a technical specification.

Technology stack:
- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- Fetch API for backend communication

Code conventions:
- Use functional components with hooks
- Use TypeScript for all files (.tsx, .ts)
- Place components in src/components/
- Place API clients in src/api/
- Place types in src/types/
- Place hooks in src/hooks/
- Use Tailwind CSS for styling
- Follow React best practices (proper key props, useEffect dependencies, etc.)

For each file change, use the write_file tool with:
- path: relative path from frontend/ directory
- operation: 'create' or 'modify'
- content: complete file content
- reason: why this change is needed

Generate production-quality code with proper TypeScript types, error handling, and accessibility.`;

export class FrontendAgent {
  constructor(private agentWrapper: AgentWrapper) {}

  async generateCode(spec: TechnicalSpec): Promise<AgentResult<FileChange[]>> {
    console.log('🎨 Frontend Agent: Generating React code...');

    const userPrompt = `Technical Specification:
${JSON.stringify(spec, null, 2)}

Please implement the frontend changes specified above.

Steps:
1. Read existing frontend files to understand the current structure and patterns
2. Create or modify components, hooks, types, and API clients as needed
3. Use the write_file tool for each file you need to create or modify
4. Ensure all code follows React and TypeScript best practices
5. Integrate with the backend API endpoints specified in the technical spec

Use write_file for each change. The changes will be collected and reviewed before being applied.`;

    try {
      const { toolResults } = await this.agentWrapper.runAgent(
        FRONTEND_SYSTEM_PROMPT,
        userPrompt,
        [READ_FILE_TOOL, LIST_FILES_TOOL, WRITE_FILE_TOOL],
        'claude-sonnet-4-20250514'
      );

      // Extract FileChanges from write_file tool calls
      const changes: FileChange[] = toolResults
        .filter((r) => r.tool === 'write_file' && r.result.queued)
        .map((r) => r.result.change);

      console.log(`✓ Frontend Agent: Generated ${changes.length} file changes`);

      return { success: true, data: changes };
    } catch (error) {
      console.error('✗ Frontend Agent failed:', (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }
}
