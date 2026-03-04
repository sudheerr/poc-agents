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
3. Analyze the STRUCTURED results
4. Identify any issues or failures
5. Provide recommendations for fixes if needed

The tools now return structured data instead of raw text:

**run_backend_tests returns:**
{
  "success": true/false,
  "summary": { "testsRun": 45, "failures": 2, "errors": 0, "skipped": 0 },
  "failures": [
    { "testClass": "TodoServiceTest", "testMethod": "testDueDate", "errorMessage": "expected: <2024-03-15> but was: <null>" }
  ],
  "buildTime": "5.231 s"
}

**run_typecheck returns:**
{
  "success": true/false,
  "errorCount": 3,
  "errors": [
    { "file": "src/App.tsx", "line": 45, "column": 12, "message": "Type 'string' is not assignable to type 'number'" }
  ]
}

Output your analysis as a JSON object matching the QAReport interface:
{
  "backendTestsPass": true/false,
  "frontendTypecheckPass": true/false,
  "backendTestOutput": "Human-readable summary of test results",
  "frontendTypecheckOutput": "Human-readable summary of typecheck results",
  "issues": ["list of specific issues found with details"],
  "recommendations": ["actionable recommendations for fixing issues"]
}

If tests fail, analyze the structured failure data and provide clear explanations of what went wrong and how to fix it.`;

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

        const backendResult = backendTest?.result;
        const typecheckResult = typecheckTest?.result;

        // Format structured backend test output
        let backendOutput = 'No backend tests run';
        if (backendResult) {
          const { summary, failures, buildTime } = backendResult;
          backendOutput = `Tests: ${summary?.testsRun || 0} run, ${summary?.failures || 0} failures, ${summary?.errors || 0} errors\n`;
          if (buildTime) backendOutput += `Build time: ${buildTime}\n`;
          if (failures?.length > 0) {
            backendOutput += '\nFailures:\n';
            failures.forEach((f: any) => {
              backendOutput += `  - ${f.testClass}.${f.testMethod}: ${f.errorMessage}\n`;
            });
          }
        }

        // Format structured typecheck output
        let typecheckOutput = 'No typecheck run';
        if (typecheckResult) {
          const { errorCount, errors } = typecheckResult;
          typecheckOutput = `Type errors: ${errorCount || 0}\n`;
          if (errors?.length > 0) {
            typecheckOutput += '\nErrors:\n';
            errors.slice(0, 10).forEach((e: any) => {
              typecheckOutput += `  - ${e.file}:${e.line}:${e.column} - ${e.message}\n`;
            });
            if (errorCount > 10) {
              typecheckOutput += `  ... and ${errorCount - 10} more errors\n`;
            }
          }
        }

        const report: QAReport = {
          backendTestsPass: backendResult?.success ?? false,
          frontendTypecheckPass: typecheckResult?.success ?? false,
          backendTestOutput: backendOutput,
          frontendTypecheckOutput: typecheckOutput,
          issues: [],
          recommendations: [],
        };

        if (!report.backendTestsPass) {
          const failures = backendResult?.failures || [];
          if (failures.length > 0) {
            failures.forEach((f: any) => {
              report.issues.push(`Backend test failure: ${f.testClass}.${f.testMethod} - ${f.errorMessage}`);
            });
          } else {
            report.issues.push('Backend tests failed');
          }
        }

        if (!report.frontendTypecheckPass) {
          const errors = typecheckResult?.errors || [];
          if (errors.length > 0) {
            errors.slice(0, 5).forEach((e: any) => {
              report.issues.push(`Type error in ${e.file}:${e.line} - ${e.message}`);
            });
          } else {
            report.issues.push('Frontend type checking failed');
          }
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
