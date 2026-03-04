/**
 * Wrapper for interacting with Claude API
 */

import Anthropic from '@anthropic-ai/sdk';
import { FileTools } from './file-tools';
import { TestTools } from './test-tools';
import { FileChange } from '../types/pipeline';

export class AgentWrapper {
  private anthropic: Anthropic;
  private fileTools: FileTools;
  private testTools: TestTools;

  constructor(
    apiKey: string,
    private targetAppPath: string
  ) {
    this.anthropic = new Anthropic({ apiKey });
    this.fileTools = new FileTools(targetAppPath);
    this.testTools = new TestTools(targetAppPath);
  }

  async runAgent(
    systemPrompt: string,
    userPrompt: string,
    tools: any[],
    model: string = 'claude-sonnet-4-20250514'
  ): Promise<{ response: string; toolResults: any[] }> {
    const messages: Anthropic.MessageParam[] = [
      { role: 'user', content: userPrompt },
    ];

    let toolResults: any[] = [];
    let continueLoop = true;

    while (continueLoop) {
      const response = await this.anthropic.messages.create({
        model,
        max_tokens: 8000,
        system: systemPrompt,
        messages,
        tools,
      });

      if (response.stop_reason === 'end_turn') {
        const textContent = response.content.find((c) => c.type === 'text');
        return {
          response: textContent ? (textContent as any).text : '',
          toolResults,
        };
      }

      if (response.stop_reason === 'tool_use') {
        const assistantMessage: Anthropic.MessageParam = {
          role: 'assistant',
          content: response.content,
        };
        messages.push(assistantMessage);

        const toolUseBlocks = response.content.filter(
          (c) => c.type === 'tool_use'
        );

        const toolResultContent: Anthropic.ToolResultBlockParam[] = [];

        for (const toolUse of toolUseBlocks) {
          if (toolUse.type !== 'tool_use') continue;

          const result = await this.executeTool(
            toolUse.name,
            toolUse.input as any
          );
          toolResults.push({ tool: toolUse.name, input: toolUse.input, result });

          toolResultContent.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: JSON.stringify(result),
          });
        }

        messages.push({
          role: 'user',
          content: toolResultContent,
        });
      } else {
        continueLoop = false;
      }
    }

    return { response: '', toolResults };
  }

  private async executeTool(toolName: string, input: any): Promise<any> {
    try {
      switch (toolName) {
        case 'read_file':
          return { content: this.fileTools.readFile(input.path) };

        case 'list_files':
          return { files: this.fileTools.listFiles(input.path, input.recursive) };

        case 'write_file':
          const fileChange: FileChange = {
            path: input.path,
            operation: input.operation,
            content: input.content,
            reason: input.reason,
          };
          return { queued: true, change: this.fileTools.queueFileChange(fileChange) };

        case 'run_backend_tests':
          return this.testTools.runBackendTests();

        case 'run_typecheck':
          return this.testTools.runTypecheck();

        default:
          return { error: `Unknown tool: ${toolName}` };
      }
    } catch (error) {
      return { error: (error as Error).message };
    }
  }
}
