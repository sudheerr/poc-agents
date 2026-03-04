/**
 * QA Agent - Runs tests and validates code consistency
 */

import { AgentWrapper } from '../tools/agent-wrapper';
import { RUN_BACKEND_TESTS_TOOL, RUN_TYPECHECK_TOOL } from '../types/tools';
import { QAReport, AgentResult } from '../types/pipeline';

const QA_SYSTEM_PROMPT = `You are a QA engineer responsible for validating code changes.

Your task is to:
1. Run backend tests using the run_backend_tests tool
2. Run frontend type checking using the run_typecheck tool
3. Analyze the results
4. Identify any issues or failures
5. Provide recommendations for fixes if needed

Output your analysis as a JSON object matching the QAReport interface:
{
  "backendTestsPass": true/false,
  "frontendTypecheckPass": true/false,
  "backendTestOutput": "...",
  "frontendTypecheckOutput": "...",
  "issues": ["list of issues found"],
  "recommendations": ["list of recommendations"]
}

If tests fail, provide clear explanations of what went wrong and how to fix it.`;

export class QAAgent {
  constructor(private agentWrapper: AgentWrapper) {}

  async runTests(): Promise<AgentResult<QAReport>> {
    console.log('🧪 QA Agent: Running tests...');

    const userPrompt = `Please run all tests and validations:

1. Run backend tests using run_backend_tests
2. Run frontend type checking using run_typecheck
3. Analyze the results and create a QA report

End your response with a JSON block containing the QAReport.`;

    try {
      const { response, toolResults } = await this.agentWrapper.runAgent(
        QA_SYSTEM_PROMPT,
        userPrompt,
        [RUN_BACKEND_TESTS_TOOL, RUN_TYPECHECK_TOOL],
        'claude-sonnet-4-20250514'
      );

      // Extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        // Fallback: create report from tool results
        const backendTest = toolResults.find((r) => r.tool === 'run_backend_tests');
        const typecheckTest = toolResults.find((r) => r.tool === 'run_typecheck');

        const report: QAReport = {
          backendTestsPass: backendTest?.result?.success ?? false,
          frontendTypecheckPass: typecheckTest?.result?.success ?? false,
          backendTestOutput: backendTest?.result?.output,
          frontendTypecheckOutput: typecheckTest?.result?.output,
          issues: [],
          recommendations: [],
        };

        if (!report.backendTestsPass) {
          report.issues.push('Backend tests failed');
        }
        if (!report.frontendTypecheckPass) {
          report.issues.push('Frontend type checking failed');
        }

        console.log(`✓ QA Agent: Tests ${report.issues.length === 0 ? 'passed' : 'failed'}`);
        return { success: true, data: report };
      }

      const report: QAReport = JSON.parse(jsonMatch[0]);
      console.log(`✓ QA Agent: Tests ${report.issues.length === 0 ? 'passed' : 'failed'}`);

      return { success: true, data: report };
    } catch (error) {
      console.error('✗ QA Agent failed:', (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }
}
