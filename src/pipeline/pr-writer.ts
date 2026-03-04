/**
 * PR Writer Agent - Generates pull request description
 */

import Anthropic from '@anthropic-ai/sdk';
import { PipelineContext, AgentResult } from '../types/pipeline';

const PR_WRITER_SYSTEM_PROMPT = `You are a technical writer creating pull request descriptions.

Your task is to synthesize information from the entire development pipeline into a clear, comprehensive PR description.

Format the PR description in Markdown with:

## Summary
Brief overview of the feature and what was implemented

## Changes
### Backend
- List backend changes (files, new endpoints, database changes)

### Frontend
- List frontend changes (components, UI updates, API integrations)

## Testing
- Test results summary
- Any issues found and resolved

## Implementation Notes
- Key technical decisions
- Patterns followed
- Any caveats or follow-up items

Keep it concise but informative. Focus on what reviewers need to know.`;

export class PRWriter {
  private anthropic: Anthropic;

  constructor(apiKey: string) {
    this.anthropic = new Anthropic({ apiKey });
  }

  async generatePR(context: PipelineContext): Promise<AgentResult<string>> {
    console.log('📝 PR Writer: Generating pull request description...');

    const userPrompt = `Please create a pull request description for the following feature implementation:

Feature Request: ${context.featureRequest}

Technical Specification:
${JSON.stringify(context.spec, null, 2)}

Backend Changes (${context.backendChanges?.length || 0} files):
${context.backendChanges?.map((c) => `- ${c.operation} ${c.path}: ${c.reason}`).join('\n') || 'None'}

Frontend Changes (${context.frontendChanges?.length || 0} files):
${context.frontendChanges?.map((c) => `- ${c.operation} ${c.path}: ${c.reason}`).join('\n') || 'None'}

QA Report:
${JSON.stringify(context.qaReport, null, 2)}

Generate a comprehensive pull request description in Markdown format.`;

    try {
      const response = await this.anthropic.messages.create({
        model:  'claude-sonnet-4-20250514',
        max_tokens: 2000,
        system: PR_WRITER_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
      });

      const textContent = response.content.find((c) => c.type === 'text');
      const prDescription = textContent ? (textContent as any).text : '';

      console.log('✓ PR Writer: Description generated');

      return { success: true, data: prDescription };
    } catch (error) {
      console.error('✗ PR Writer failed:', (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }
}
