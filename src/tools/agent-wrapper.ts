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
    console.log(`\n📡 Calling Claude API (${model})...`);
    console.log(`   Available tools: ${tools.map(t => t.name).join(', ')}`);

    const messages: Anthropic.MessageParam[] = [
      { role: 'user', content: userPrompt },
    ];

    let toolResults: any[] = [];
    let continueLoop = true;
    let turnCount = 0;

    while (continueLoop) {
      turnCount++;
      console.log(`\n🔄 Turn ${turnCount}: Sending request to Claude...`);

      const response = await this.anthropic.messages.create({
        model,
        max_tokens: 8000,
        system: systemPrompt,
        messages,
        tools,
      });

      console.log(`   Stop reason: ${response.stop_reason}`);
      console.log(`   Input tokens: ${response.usage.input_tokens}, Output tokens: ${response.usage.output_tokens}`);

      // Log any text content from Claude
      const textBlocks = response.content.filter((c) => c.type === 'text');
      if (textBlocks.length > 0) {
        for (const block of textBlocks) {
          const text = (block as any).text;
          const preview = text.length > 200 ? text.substring(0, 200) + '...' : text;
          console.log(`   💬 Claude says: ${preview}`);
        }
      }

      if (response.stop_reason === 'end_turn') {
        const textContent = response.content.find((c) => c.type === 'text');
        console.log(`\n✅ Agent completed successfully`);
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

        console.log(`   🔧 Agent requesting ${toolUseBlocks.length} tool(s):`);

        const toolResultContent: Anthropic.ToolResultBlockParam[] = [];

        for (const toolUse of toolUseBlocks) {
          if (toolUse.type !== 'tool_use') continue;

          console.log(`\n   → Tool: ${toolUse.name}`);
          console.log(`     Input: ${JSON.stringify(toolUse.input, null, 2).split('\n').join('\n     ')}`);

          const result = await this.executeTool(
            toolUse.name,
            toolUse.input as any
          );
          toolResults.push({ tool: toolUse.name, input: toolUse.input, result });

          // Log result preview
          const resultStr = JSON.stringify(result);
          const resultPreview = resultStr.length > 300 ? resultStr.substring(0, 300) + '...' : resultStr;
          console.log(`     Result: ${resultPreview}`);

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
          console.log(`     📖 Reading: ${input.path}`);
          const content = this.fileTools.readFile(input.path);
          console.log(`     ✓ Read ${content.length} characters`);
          return { content };

        case 'list_files':
          console.log(`     📂 Listing: ${input.path} (recursive: ${input.recursive || false})`);
          const files = this.fileTools.listFiles(input.path, input.recursive);
          console.log(`     ✓ Found ${files.length} files`);
          return { files };

        case 'write_file':
          console.log(`     ✏️  Queuing ${input.operation}: ${input.path}`);
          const fileChange: FileChange = {
            path: input.path,
            operation: input.operation,
            content: input.content,
            reason: input.reason,
          };
          console.log(`     ✓ Queued (${input.content?.length || 0} characters)`);
          return { queued: true, change: this.fileTools.queueFileChange(fileChange) };

        case 'run_backend_tests':
          console.log(`     🧪 Running backend tests...`);
          const backendResult = this.testTools.runBackendTests();
          console.log(`     ${backendResult.success ? '✓' : '✗'} Tests ${backendResult.success ? 'passed' : 'failed'}`);
          return backendResult;

        case 'run_typecheck':
          console.log(`     🔍 Running frontend typecheck...`);
          const typecheckResult = this.testTools.runTypecheck();
          console.log(`     ${typecheckResult.success ? '✓' : '✗'} Typecheck ${typecheckResult.success ? 'passed' : 'failed'}`);
          return typecheckResult;

        default:
          return { error: `Unknown tool: ${toolName}` };
      }
    } catch (error) {
      console.log(`     ✗ Error: ${(error as Error).message}`);
      return { error: (error as Error).message };
    }
  }
}
