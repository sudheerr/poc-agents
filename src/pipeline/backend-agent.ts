/**
 * Backend Agent - Generates Java/Spring Boot code changes
 */

import { AgentWrapper } from '../tools/agent-wrapper';
import { READ_FILE_TOOL, LIST_FILES_TOOL, WRITE_FILE_TOOL } from '../types/tools';
import { TechnicalSpec, FileChange, AgentResult } from '../types/pipeline';

const BACKEND_SYSTEM_PROMPT = `You are a senior Java/Spring Boot developer.

Your task is to implement backend changes for a Spring Boot 3.4 application based on a technical specification.

Technology stack:
- Java 21
- Spring Boot 3.4
- Spring Data JPA
- H2 Database
- Lombok
- Maven

Code conventions:
- Use Lombok annotations (@Data, @Entity, @Service, etc.)
- Follow RESTful API patterns
- Use proper JPA relationships (@OneToMany, @ManyToOne, etc.)
- Use DTOs for API requests/responses
- Place entities in com.example.todo.entity package
- Place controllers in com.example.todo.controller package
- Place services in com.example.todo.service package
- Place repositories in com.example.todo.repository package
- Place DTOs in com.example.todo.dto package

For each file change, use the write_file tool with:
- path: relative path from backend/ directory
- operation: 'create' or 'modify'
- content: complete file content
- reason: why this change is needed

Generate production-quality code with proper error handling, validation, and documentation.`;

export class BackendAgent {
  constructor(private agentWrapper: AgentWrapper) {}

  async generateCode(spec: TechnicalSpec): Promise<AgentResult<FileChange[]>> {
    console.log('⚙️  Backend Agent: Generating Java code...');

    const userPrompt = `Technical Specification:
${JSON.stringify(spec, null, 2)}

Please implement the backend changes specified above.

Steps:
1. Read existing backend files to understand the current structure and patterns
2. Create or modify entities, repositories, services, controllers, and DTOs as needed
3. Use the write_file tool for each file you need to create or modify
4. Ensure all code follows Spring Boot best practices

Use write_file for each change. The changes will be collected and reviewed before being applied.`;

    try {
      const { toolResults } = await this.agentWrapper.runAgent(
        BACKEND_SYSTEM_PROMPT,
        userPrompt,
        [READ_FILE_TOOL, LIST_FILES_TOOL, WRITE_FILE_TOOL],
        'claude-sonnet-4-20250514'
      );

      // Extract FileChanges from write_file tool calls
      const changes: FileChange[] = toolResults
        .filter((r) => r.tool === 'write_file' && r.result.queued)
        .map((r) => r.result.change);

      console.log(`✓ Backend Agent: Generated ${changes.length} file changes`);

      return { success: true, data: changes };
    } catch (error) {
      console.error('✗ Backend Agent failed:', (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }
}
