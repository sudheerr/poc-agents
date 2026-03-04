/**
 * Test execution tools for agents
 */

import { execSync } from 'child_process';
import * as path from 'path';

interface TestSummary {
  testsRun: number;
  failures: number;
  errors: number;
  skipped: number;
}

interface TestFailure {
  testClass: string;
  testMethod: string;
  errorMessage: string;
}

interface BackendTestResult {
  success: boolean;
  summary: TestSummary;
  failures: TestFailure[];
  buildTime?: string;
  rawOutput?: string; // Only included if parsing fails
}

interface TypeErrorDetail {
  file: string;
  line: number;
  column: number;
  message: string;
}

interface TypecheckResult {
  success: boolean;
  errorCount: number;
  errors: TypeErrorDetail[];
  rawOutput?: string; // Only included if parsing fails
}

export class TestTools {
  constructor(private targetAppPath: string) {}

  /**
   * Parse Maven test output to extract structured test results
   */
  private parseMavenOutput(output: string): {
    summary: TestSummary;
    failures: TestFailure[];
    buildTime?: string;
  } {
    const summary: TestSummary = {
      testsRun: 0,
      failures: 0,
      errors: 0,
      skipped: 0,
    };
    const failures: TestFailure[] = [];

    // Extract test summary: "Tests run: 45, Failures: 2, Errors: 0, Skipped: 0"
    const summaryMatch = output.match(/Tests run: (\d+),\s*Failures: (\d+),\s*Errors: (\d+),\s*Skipped: (\d+)/);
    if (summaryMatch) {
      summary.testsRun = parseInt(summaryMatch[1]);
      summary.failures = parseInt(summaryMatch[2]);
      summary.errors = parseInt(summaryMatch[3]);
      summary.skipped = parseInt(summaryMatch[4]);
    }

    // Extract build time: "Total time: 5.231 s"
    const timeMatch = output.match(/Total time:\s*([\d.]+\s*[sm])/);
    const buildTime = timeMatch ? timeMatch[1] : undefined;

    // Extract failure details from test output
    // Pattern: "testMethodName(com.example.TestClass)" followed by error
    const lines = output.split('\n');
    let currentTest: { class: string; method: string } | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Match test failures: "testDueDate(com.example.todo.TodoServiceTest)"
      const testMatch = line.match(/^(\w+)\(([\w.]+)\)/);
      if (testMatch) {
        currentTest = {
          method: testMatch[1],
          class: testMatch[2],
        };
      }

      // Match error messages that follow
      if (currentTest && (line.includes('expected:') || line.includes('Exception') || line.includes('Error:'))) {
        const errorLine = line.trim();
        if (errorLine && !errorLine.startsWith('[')) {
          failures.push({
            testClass: currentTest.class,
            testMethod: currentTest.method,
            errorMessage: errorLine,
          });
          currentTest = null; // Reset after capturing error
        }
      }
    }

    // If no failures were parsed but summary shows failures, include last 50 lines
    if (failures.length === 0 && (summary.failures > 0 || summary.errors > 0)) {
      const lastLines = lines.slice(-50).join('\n');
      failures.push({
        testClass: 'Unknown',
        testMethod: 'Unknown',
        errorMessage: `Could not parse specific failures. Last 50 lines:\n${lastLines}`,
      });
    }

    return { summary, failures, buildTime };
  }

  /**
   * Parse TypeScript compiler output to extract type errors
   */
  private parseTypescriptOutput(output: string): {
    errorCount: number;
    errors: TypeErrorDetail[];
  } {
    const errors: TypeErrorDetail[] = [];

    // TypeScript error pattern: "src/App.tsx(45,12): error TS2322: Type 'string' is not assignable to type 'number'."
    const errorPattern = /^(.+?)\((\d+),(\d+)\):\s*error\s+TS\d+:\s*(.+)$/gm;

    let match;
    while ((match = errorPattern.exec(output)) !== null && errors.length < 50) {
      errors.push({
        file: match[1],
        line: parseInt(match[2]),
        column: parseInt(match[3]),
        message: match[4],
      });
    }

    // Alternative pattern: "src/App.tsx:45:12 - error TS2322: ..."
    if (errors.length === 0) {
      const altPattern = /^(.+?):(\d+):(\d+)\s*-\s*error\s+TS\d+:\s*(.+)$/gm;
      while ((match = altPattern.exec(output)) !== null && errors.length < 50) {
        errors.push({
          file: match[1],
          line: parseInt(match[2]),
          column: parseInt(match[3]),
          message: match[4],
        });
      }
    }

    // Count total errors from summary line: "Found 15 errors in 3 files."
    const countMatch = output.match(/Found (\d+) errors?/);
    const errorCount = countMatch ? parseInt(countMatch[1]) : errors.length;

    return { errorCount, errors };
  }

  runBackendTests(): BackendTestResult {
    try {
      const backendPath = path.join(this.targetAppPath, 'backend');
      const output = execSync('./mvnw test', {
        cwd: backendPath,
        encoding: 'utf-8',
        stdio: 'pipe',
      });

      const { summary, failures, buildTime } = this.parseMavenOutput(output);

      return {
        success: true,
        summary,
        failures,
        buildTime,
      };
    } catch (error: any) {
      const output = error.stdout || error.stderr || error.message;

      try {
        const { summary, failures, buildTime } = this.parseMavenOutput(output);
        return {
          success: false,
          summary,
          failures,
          buildTime,
        };
      } catch (parseError) {
        // If parsing fails, return raw output (truncated)
        const truncated = output.length > 5000 ? output.slice(-5000) : output;
        return {
          success: false,
          summary: { testsRun: 0, failures: 0, errors: 0, skipped: 0 },
          failures: [],
          rawOutput: truncated,
        };
      }
    }
  }

  runTypecheck(): TypecheckResult {
    try {
      const frontendPath = path.join(this.targetAppPath, 'frontend');
      const output = execSync('npm run typecheck', {
        cwd: frontendPath,
        encoding: 'utf-8',
        stdio: 'pipe',
      });

      return {
        success: true,
        errorCount: 0,
        errors: [],
      };
    } catch (error: any) {
      const output = error.stdout || error.stderr || error.message;

      try {
        const { errorCount, errors } = this.parseTypescriptOutput(output);
        return {
          success: false,
          errorCount,
          errors,
        };
      } catch (parseError) {
        // If parsing fails, return raw output (truncated)
        const truncated = output.length > 5000 ? output.slice(-5000) : output;
        return {
          success: false,
          errorCount: 0,
          errors: [],
          rawOutput: truncated,
        };
      }
    }
  }
}
