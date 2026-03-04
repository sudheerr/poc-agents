/**
 * File operation tools for agents
 */

import * as fs from 'fs';
import * as path from 'path';
import { FileChange } from '../types/pipeline';

export class FileTools {
  // Directories to exclude from file operations (prevents scanning node_modules, etc.)
  private readonly EXCLUDED_DIRS = [
    'node_modules',
    'dist',
    'build',
    'target',
    '.git',
    '.mvn',
    'coverage',
    '.next',
    '.nuxt',
    '.cache',
    'out',
    '__pycache__',
    '.venv',
    'venv',
  ];

  // File patterns to exclude (prevents reading binary/generated files)
  private readonly EXCLUDED_PATTERNS = [
    /node_modules/,
    /\.min\.js$/,
    /\.map$/,
    /\.log$/,
    /package-lock\.json$/,
    /yarn\.lock$/,
    /pnpm-lock\.yaml$/,
  ];

  constructor(private targetAppPath: string) {}

  private shouldExcludePath(relativePath: string): boolean {
    const pathParts = relativePath.split('/');

    // Check if any directory in the path matches excluded directories
    for (const part of pathParts) {
      if (this.EXCLUDED_DIRS.includes(part)) {
        return true;
      }
    }

    // Check if path matches any excluded patterns
    for (const pattern of this.EXCLUDED_PATTERNS) {
      if (pattern.test(relativePath)) {
        return true;
      }
    }

    return false;
  }

  readFile(relativePath: string): string {
    try {
      // Prevent reading from excluded paths
      if (this.shouldExcludePath(relativePath)) {
        throw new Error(`Path is excluded: ${relativePath}`);
      }

      const fullPath = path.join(this.targetAppPath, relativePath);
      return fs.readFileSync(fullPath, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to read file ${relativePath}: ${(error as Error).message}`);
    }
  }

  listFiles(relativePath: string, recursive: boolean = false): string[] {
    try {
      const fullPath = path.join(this.targetAppPath, relativePath);

      if (!recursive) {
        const entries = fs.readdirSync(fullPath);
        // Filter out excluded directories even in non-recursive mode
        return entries.filter(entry => !this.EXCLUDED_DIRS.includes(entry));
      }

      const files: string[] = [];
      const walk = (dir: string, prefix: string = '') => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          // Skip excluded directories
          if (this.EXCLUDED_DIRS.includes(entry.name)) {
            continue;
          }

          const relativeName = prefix ? `${prefix}/${entry.name}` : entry.name;

          // Skip if the full path should be excluded
          if (this.shouldExcludePath(relativeName)) {
            continue;
          }

          if (entry.isDirectory()) {
            walk(path.join(dir, entry.name), relativeName);
          } else {
            files.push(relativeName);
          }
        }
      };

      walk(fullPath);
      return files;
    } catch (error) {
      throw new Error(`Failed to list files in ${relativePath}: ${(error as Error).message}`);
    }
  }

  queueFileChange(fileChange: FileChange): FileChange {
    // In a real implementation, this would validate and queue the change
    // For now, we just return it to be collected by the agent
    return fileChange;
  }

  applyFileChanges(changes: FileChange[]): void {
    for (const change of changes) {
      const fullPath = path.join(this.targetAppPath, change.path);

      try {
        switch (change.operation) {
          case 'create':
          case 'modify':
            if (!change.content) {
              throw new Error('Content is required for create/modify operations');
            }
            const dir = path.dirname(fullPath);
            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(fullPath, change.content, 'utf-8');
            console.log(`✓ ${change.operation === 'create' ? 'Created' : 'Modified'}: ${change.path}`);
            break;

          case 'delete':
            if (fs.existsSync(fullPath)) {
              fs.unlinkSync(fullPath);
              console.log(`✓ Deleted: ${change.path}`);
            }
            break;
        }
      } catch (error) {
        console.error(`✗ Failed to ${change.operation} ${change.path}: ${(error as Error).message}`);
        throw error;
      }
    }
  }
}
