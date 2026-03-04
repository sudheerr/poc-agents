/**
 * Test execution tools for agents
 */

import { execSync } from 'child_process';
import * as path from 'path';

export class TestTools {
  constructor(private targetAppPath: string) {}

  runBackendTests(): { success: boolean; output: string } {
    try {
      const backendPath = path.join(this.targetAppPath, 'backend');
      const output = execSync('./mvnw test', {
        cwd: backendPath,
        encoding: 'utf-8',
        stdio: 'pipe',
      });
      return { success: true, output };
    } catch (error: any) {
      return {
        success: false,
        output: error.stdout || error.stderr || error.message,
      };
    }
  }

  runTypecheck(): { success: boolean; output: string } {
    try {
      const frontendPath = path.join(this.targetAppPath, 'frontend');
      const output = execSync('npm run typecheck', {
        cwd: frontendPath,
        encoding: 'utf-8',
        stdio: 'pipe',
      });
      return { success: true, output };
    } catch (error: any) {
      return {
        success: false,
        output: error.stdout || error.stderr || error.message,
      };
    }
  }
}
