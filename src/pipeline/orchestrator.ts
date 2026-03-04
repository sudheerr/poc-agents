#!/usr/bin/env node
/**
 * Orchestrator - Coordinates the multi-agent pipeline
 */

import * as readline from 'readline';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { AgentWrapper } from '../tools/agent-wrapper';
import { FileTools } from '../tools/file-tools';
import { CheckpointManager } from '../tools/checkpoint';
import { AnalystAgent } from './analyst';
import { BackendAgent } from './backend-agent';
import { FrontendAgent } from './frontend-agent';
import { QAAgent } from './qa-agent';
import { PRWriter } from './pr-writer';
import { PipelineContext } from '../types/pipeline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type PipelineStep = 'analyst' | 'codegen' | 'checkpoint' | 'apply' | 'qa' | 'pr' | 'commit';

class Orchestrator {
  private context: PipelineContext;
  private apiKey: string;
  private targetAppPath: string;
  private checkpointManager: CheckpointManager;
  private resumeFrom?: PipelineStep;
  private autoCommit: boolean = false;

  constructor() {
    this.apiKey = process.env.ANTHROPIC_API_KEY || '';
    if (!this.apiKey) {
      console.error('❌ ANTHROPIC_API_KEY environment variable is required');
      process.exit(1);
    }

    // Target app is in the target-app directory
    this.targetAppPath = path.join(__dirname, '../../target-app');
    this.checkpointManager = new CheckpointManager(path.join(__dirname, '../..'));

    // Parse command line arguments
    const args = process.argv.slice(2);
    const resumeFlag = args.find(arg => arg === '--resume');
    const fromFlag = args.findIndex(arg => arg === '--from');
    this.autoCommit = args.includes('--commit');

    if (resumeFlag || fromFlag !== -1) {
      // Resume mode
      const checkpoint = this.checkpointManager.loadCheckpoint();
      if (!checkpoint) {
        console.error('❌ No checkpoint found. Run the pipeline first.');
        process.exit(1);
      }

      this.context = checkpoint.context;

      // Determine which step to resume from
      if (fromFlag !== -1 && args[fromFlag + 1]) {
        this.resumeFrom = args[fromFlag + 1] as PipelineStep;
      } else {
        this.resumeFrom = checkpoint.step as PipelineStep;
      }

      console.log(`🔄 Resuming from step: ${this.resumeFrom}`);
    } else {
      // Normal mode - new run
      const featureRequest = args.filter(arg => !arg.startsWith('--')).join(' ');
      if (!featureRequest) {
        console.error('❌ Usage: npm run pipeline "Feature description" [--commit]');
        console.error('   Or: npm run pipeline --resume [--from <step>] [--commit]');
        console.error('');
        console.error('Options:');
        console.error('  --commit    Automatically create a git commit with PR description');
        console.error('  --resume    Resume from last checkpoint');
        console.error('  --from <step>  Resume from specific step (analyst|codegen|qa|pr|commit)');
        process.exit(1);
      }

      this.context = {
        featureRequest,
        targetAppPath: this.targetAppPath,
      };

      // Clear old checkpoint for fresh run
      this.checkpointManager.clearCheckpoint();
    }
  }

  private shouldRunStep(step: PipelineStep): boolean {
    if (!this.resumeFrom) return true;

    const stepOrder: PipelineStep[] = ['analyst', 'codegen', 'checkpoint', 'apply', 'qa', 'pr', 'commit'];
    const resumeIndex = stepOrder.indexOf(this.resumeFrom);
    const currentIndex = stepOrder.indexOf(step);

    return currentIndex >= resumeIndex;
  }

  async run(): Promise<void> {
    console.log('\n' + '='.repeat(70));
    console.log(this.resumeFrom ? '🔄 RESUMING PIPELINE' : '🚀 MULTI-AGENT PIPELINE STARTING');
    console.log('='.repeat(70));
    console.log(`📋 Feature Request: ${this.context.featureRequest}`);
    console.log(`📁 Target App: ${this.targetAppPath}`);
    if (this.resumeFrom) {
      console.log(`⏩ Resuming from: ${this.resumeFrom}`);
    }
    console.log('='.repeat(70) + '\n');

    try {
      // Step 1: Analyst
      if (this.shouldRunStep('analyst')) {
        console.log('\n' + '─'.repeat(70));
        console.log('STEP 1/5: CODEBASE ANALYSIS');
        console.log('─'.repeat(70));
        await this.runAnalyst();
        this.checkpointManager.saveCheckpoint('codegen', this.context);
      } else {
        console.log('\n⏭️  Skipping STEP 1/5: CODEBASE ANALYSIS (using checkpoint)');
      }

      // Step 2: Backend and Frontend agents (parallel)
      if (this.shouldRunStep('codegen')) {
        console.log('\n' + '─'.repeat(70));
        console.log('STEP 2/5: CODE GENERATION (PARALLEL)');
        console.log('─'.repeat(70));
        await this.runCodeGenerators();
        this.checkpointManager.saveCheckpoint('checkpoint', this.context);
      } else {
        console.log('\n⏭️  Skipping STEP 2/5: CODE GENERATION (using checkpoint)');
      }

      // Human checkpoint
      if (this.shouldRunStep('checkpoint')) {
        console.log('\n' + '─'.repeat(70));
        console.log('STEP 3/5: HUMAN REVIEW & APPROVAL');
        console.log('─'.repeat(70));
        await this.humanCheckpoint();
        this.checkpointManager.saveCheckpoint('apply', this.context);
      } else {
        console.log('\n⏭️  Skipping STEP 3/5: HUMAN REVIEW (using checkpoint)');
      }

      // Step 3: Apply changes
      if (this.shouldRunStep('apply')) {
        console.log('\n' + '─'.repeat(70));
        console.log('STEP 4/5: APPLYING FILE CHANGES');
        console.log('─'.repeat(70));
        this.applyChanges();
        this.checkpointManager.saveCheckpoint('qa', this.context);
      } else {
        console.log('\n⏭️  Skipping STEP 4/5: APPLYING CHANGES (already applied)');
      }

      // Step 4: QA
      if (this.shouldRunStep('qa')) {
        console.log('\n' + '─'.repeat(70));
        console.log('STEP 5/5: QUALITY ASSURANCE');
        console.log('─'.repeat(70));
        await this.runQA();
        this.checkpointManager.saveCheckpoint('pr', this.context);
      } else {
        console.log('\n⏭️  Skipping STEP 5/5: QA (using checkpoint)');
      }

      // Step 5: PR Writer
      if (this.shouldRunStep('pr')) {
        console.log('\n' + '─'.repeat(70));
        console.log('GENERATING PR DESCRIPTION');
        console.log('─'.repeat(70));
        await this.runPRWriter();
        this.checkpointManager.saveCheckpoint('commit', this.context);
      } else {
        console.log('\n⏭️  Skipping PR GENERATION (using checkpoint)');
      }

      // Step 6: Git Commit (optional)
      if (this.autoCommit && this.shouldRunStep('commit')) {
        console.log('\n' + '─'.repeat(70));
        console.log('CREATING GIT COMMIT');
        console.log('─'.repeat(70));
        await this.createGitCommit();
      } else if (!this.autoCommit) {
        console.log('\n💡 Tip: Use --commit flag to automatically create a git commit');
      }

      console.log('\n' + '='.repeat(70));
      console.log('✅ PIPELINE COMPLETED SUCCESSFULLY');
      console.log('='.repeat(70) + '\n');
      this.displayResults();

      // Clear checkpoint on successful completion
      this.checkpointManager.clearCheckpoint();
    } catch (error) {
      console.log('\n' + '='.repeat(70));
      console.error('❌ PIPELINE FAILED');
      console.log('='.repeat(70));
      console.error(`Error: ${(error as Error).message}`);
      if ((error as Error).stack) {
        console.error('\nStack trace:');
        console.error((error as Error).stack);
      }
      console.log('\n💡 Tip: Resume from this point with: npm run pipeline --resume');
      process.exit(1);
    }
  }

  private async runAnalyst(): Promise<void> {
    console.log('🔍 Initializing Analyst Agent...');
    const agentWrapper = new AgentWrapper(this.apiKey, this.targetAppPath);
    const analyst = new AnalystAgent(agentWrapper);

    const result = await analyst.analyze(this.context.featureRequest);
    if (!result.success || !result.data) {
      throw new Error('Analyst failed to generate specification');
    }

    this.context.spec = result.data;

    console.log('\n📋 Technical Specification Generated:');
    console.log(`   Backend changes: ${Object.values(result.data.backendChanges || {}).flat().length} items`);
    console.log(`   Frontend changes: ${Object.values(result.data.frontendChanges || {}).flat().length} items`);
    console.log(`   API changes: ${(result.data.apiChanges?.newEndpoints?.length || 0) + (result.data.apiChanges?.modifiedEndpoints?.length || 0)} endpoints`);
  }

  private async runCodeGenerators(): Promise<void> {
    if (!this.context.spec) {
      throw new Error('No specification available');
    }

    console.log('🔧 Initializing Backend and Frontend agents...');
    console.log('   Running agents in parallel for faster execution...\n');

    const agentWrapper = new AgentWrapper(this.apiKey, this.targetAppPath);

    // Run backend and frontend agents in parallel
    const [backendResult, frontendResult] = await Promise.all([
      (async () => {
        console.log('⚙️  [BACKEND] Starting Java/Spring Boot code generation...');
        const result = await new BackendAgent(agentWrapper).generateCode(this.context.spec!);
        console.log('⚙️  [BACKEND] Code generation complete');
        return result;
      })(),
      (async () => {
        console.log('🎨 [FRONTEND] Starting React/TypeScript code generation...');
        const result = await new FrontendAgent(agentWrapper).generateCode(this.context.spec!);
        console.log('🎨 [FRONTEND] Code generation complete');
        return result;
      })(),
    ]);

    if (!backendResult.success || !backendResult.data) {
      throw new Error('Backend agent failed');
    }
    if (!frontendResult.success || !frontendResult.data) {
      throw new Error('Frontend agent failed');
    }

    this.context.backendChanges = backendResult.data;
    this.context.frontendChanges = frontendResult.data;

    console.log('\n📊 Code Generation Summary:');
    console.log(`   Backend: ${backendResult.data.length} file(s) changed`);
    console.log(`   Frontend: ${frontendResult.data.length} file(s) changed`);
  }

  private async humanCheckpoint(): Promise<void> {
    const allChanges = [
      ...(this.context.backendChanges || []).map((c) => ({ ...c, type: 'backend' })),
      ...(this.context.frontendChanges || []).map((c) => ({ ...c, type: 'frontend' })),
    ];

    console.log(`\n⏸️  Review ${allChanges.length} proposed file changes:`);
    console.log('='.repeat(70));

    const creates = allChanges.filter(c => c.operation === 'create').length;
    const modifies = allChanges.filter(c => c.operation === 'modify').length;
    const deletes = allChanges.filter(c => c.operation === 'delete').length;

    console.log(`\n📊 Summary: ${creates} create, ${modifies} modify, ${deletes} delete\n`);

    for (const change of allChanges) {
      const icon = change.operation === 'create' ? '➕' : change.operation === 'modify' ? '✏️' : '🗑️';
      console.log(`${icon} [${change.type.toUpperCase()}] ${change.operation.toUpperCase()} ${change.path}`);
      console.log(`   └─ ${change.reason}\n`);
    }

    console.log('='.repeat(70));

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const answer = await new Promise<string>((resolve) => {
      rl.question('\n✋ Apply these changes? (yes/no): ', resolve);
    });

    rl.close();

    if (answer.toLowerCase() !== 'yes' && answer.toLowerCase() !== 'y') {
      console.log('\n❌ Changes rejected by user. Exiting.');
      process.exit(0);
    }

    console.log('\n✅ Changes approved. Applying...\n');
  }

  private applyChanges(): void {
    console.log('💾 Writing files to disk...\n');
    const fileTools = new FileTools(this.targetAppPath);

    const backendChanges = (this.context.backendChanges || []).map((c) => ({
      ...c,
      path: `backend/${c.path}`,
    }));

    const frontendChanges = (this.context.frontendChanges || []).map((c) => ({
      ...c,
      path: `frontend/${c.path}`,
    }));

    const allChanges = [...backendChanges, ...frontendChanges];
    console.log(`Processing ${allChanges.length} file changes...\n`);

    fileTools.applyFileChanges(allChanges);

    console.log(`\n✅ All changes applied successfully`);
  }

  private async runQA(): Promise<void> {
    console.log('🧪 Initializing QA Agent...');
    const agentWrapper = new AgentWrapper(this.apiKey, this.targetAppPath);
    const qaAgent = new QAAgent(agentWrapper);

    const result = await qaAgent.runTests();
    if (!result.success || !result.data) {
      throw new Error('QA agent failed');
    }

    this.context.qaReport = result.data;

    console.log('\n📋 QA Results:');
    console.log(`   Backend tests: ${result.data.backendTestsPass ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`   Frontend typecheck: ${result.data.frontendTypecheckPass ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`   Issues found: ${result.data.issues.length}`);

    if (result.data.issues.length > 0) {
      console.log('\n⚠️  Issues:');
      result.data.issues.forEach(issue => console.log(`   - ${issue}`));
    }
  }

  private async runPRWriter(): Promise<void> {
    console.log('📝 Initializing PR Writer Agent...');
    const prWriter = new PRWriter(this.apiKey);

    const result = await prWriter.generatePR(this.context);
    if (!result.success || !result.data) {
      throw new Error('PR writer failed');
    }

    this.context.prDescription = result.data;
    console.log('✅ PR description generated');
  }

  private async createGitCommit(): Promise<void> {
    console.log('\n📦 Creating git commit...');

    const { execSync } = await import('child_process');

    try {
      // Check if target-app is a git repo
      try {
        execSync('git rev-parse --is-inside-work-tree', {
          cwd: this.targetAppPath,
          stdio: 'pipe',
        });
      } catch {
        console.log('⚠️  Target app is not a git repository. Skipping commit.');
        return;
      }

      // Check if there are changes to commit
      const status = execSync('git status --porcelain', {
        cwd: this.targetAppPath,
        encoding: 'utf-8',
      });

      if (!status.trim()) {
        console.log('ℹ️  No changes to commit');
        return;
      }

      // Stage all changes
      execSync('git add .', {
        cwd: this.targetAppPath,
        stdio: 'inherit',
      });

      // Generate commit message from PR description
      const commitMessage = this.generateCommitMessage();

      // Create commit with PR description
      execSync(`git commit -F -`, {
        cwd: this.targetAppPath,
        input: commitMessage,
        encoding: 'utf-8',
        stdio: ['pipe', 'inherit', 'inherit'],
      });

      console.log('✅ Git commit created successfully');

      // Show commit info
      const commitInfo = execSync('git log -1 --oneline', {
        cwd: this.targetAppPath,
        encoding: 'utf-8',
      });
      console.log(`   ${commitInfo.trim()}`);
    } catch (error) {
      console.error('⚠️  Failed to create git commit:', (error as Error).message);
      console.log('   You can manually commit the changes later.');
    }
  }

  private generateCommitMessage(): string {
    // Extract feature summary from PR description
    const prLines = this.context.prDescription?.split('\n') || [];

    // Try to extract the first meaningful line as commit title
    let title = this.context.featureRequest;
    for (const line of prLines) {
      const trimmed = line.trim();
      // Skip markdown headers and empty lines
      if (trimmed && !trimmed.startsWith('#') && trimmed.length > 10) {
        title = trimmed;
        break;
      }
    }

    // Keep title short (72 chars max)
    if (title.length > 72) {
      title = title.substring(0, 69) + '...';
    }

    // Build commit message with PR description as body
    const message = `${title}

${this.context.prDescription}

---
🤖 Generated by Multi-Agent Pipeline
Feature: ${this.context.featureRequest}
Files changed: ${(this.context.backendChanges?.length || 0) + (this.context.frontendChanges?.length || 0)}
Tests: ${this.context.qaReport?.backendTestsPass && this.context.qaReport?.frontendTypecheckPass ? 'Passing ✅' : 'See QA report'}
`;

    return message;
  }

  private displayResults(): void {
    console.log('='.repeat(70));
    console.log('📄 PULL REQUEST DESCRIPTION');
    console.log('='.repeat(70));
    console.log('\n' + this.context.prDescription + '\n');
    console.log('='.repeat(70));

    console.log('\n📈 Pipeline Statistics:');
    console.log(`   Files changed: ${(this.context.backendChanges?.length || 0) + (this.context.frontendChanges?.length || 0)}`);
    console.log(`   Backend files: ${this.context.backendChanges?.length || 0}`);
    console.log(`   Frontend files: ${this.context.frontendChanges?.length || 0}`);
    console.log(`   Tests passed: ${this.context.qaReport?.backendTestsPass && this.context.qaReport?.frontendTypecheckPass ? 'Yes ✅' : 'No ❌'}`);

    if (this.context.qaReport && this.context.qaReport.issues.length > 0) {
      console.log('\n⚠️  QA Issues Found:');
      this.context.qaReport.issues.forEach((issue) => console.log(`  - ${issue}`));
      if (this.context.qaReport.recommendations.length > 0) {
        console.log('\n💡 Recommendations:');
        this.context.qaReport.recommendations.forEach((rec) => console.log(`  - ${rec}`));
      }
    }

    console.log('\n' + '='.repeat(70));
  }
}

// Run the orchestrator
const orchestrator = new Orchestrator();
orchestrator.run().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
