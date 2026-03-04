#!/usr/bin/env node
/**
 * Orchestrator - Coordinates the multi-agent pipeline
 */

import * as readline from 'readline';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { AgentWrapper } from '../tools/agent-wrapper';
import { FileTools } from '../tools/file-tools';
import { AnalystAgent } from './analyst';
import { BackendAgent } from './backend-agent';
import { FrontendAgent } from './frontend-agent';
import { QAAgent } from './qa-agent';
import { PRWriter } from './pr-writer';
import { PipelineContext } from '../types/pipeline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class Orchestrator {
  private context: PipelineContext;
  private apiKey: string;
  private targetAppPath: string;

  constructor() {
    this.apiKey = process.env.ANTHROPIC_API_KEY || '';
    if (!this.apiKey) {
      console.error('❌ ANTHROPIC_API_KEY environment variable is required');
      process.exit(1);
    }

    // Target app is in the target-app directory
    this.targetAppPath = path.join(__dirname, '../../target-app');

    const featureRequest = process.argv.slice(2).join(' ');
    if (!featureRequest) {
      console.error('❌ Usage: npm run pipeline "Feature description"');
      process.exit(1);
    }

    this.context = {
      featureRequest,
      targetAppPath: this.targetAppPath,
    };
  }

  async run(): Promise<void> {
    console.log('\n' + '='.repeat(70));
    console.log('🚀 MULTI-AGENT PIPELINE STARTING');
    console.log('='.repeat(70));
    console.log(`📋 Feature Request: ${this.context.featureRequest}`);
    console.log(`📁 Target App: ${this.targetAppPath}`);
    console.log('='.repeat(70) + '\n');

    try {
      // Step 1: Analyst
      console.log('\n' + '─'.repeat(70));
      console.log('STEP 1/5: CODEBASE ANALYSIS');
      console.log('─'.repeat(70));
      await this.runAnalyst();

      // Step 2: Backend and Frontend agents (parallel)
      console.log('\n' + '─'.repeat(70));
      console.log('STEP 2/5: CODE GENERATION (PARALLEL)');
      console.log('─'.repeat(70));
      await this.runCodeGenerators();

      // Human checkpoint
      console.log('\n' + '─'.repeat(70));
      console.log('STEP 3/5: HUMAN REVIEW & APPROVAL');
      console.log('─'.repeat(70));
      await this.humanCheckpoint();

      // Step 3: Apply changes
      console.log('\n' + '─'.repeat(70));
      console.log('STEP 4/5: APPLYING FILE CHANGES');
      console.log('─'.repeat(70));
      this.applyChanges();

      // Step 4: QA
      console.log('\n' + '─'.repeat(70));
      console.log('STEP 5/5: QUALITY ASSURANCE');
      console.log('─'.repeat(70));
      await this.runQA();

      // Step 5: PR Writer
      console.log('\n' + '─'.repeat(70));
      console.log('GENERATING PR DESCRIPTION');
      console.log('─'.repeat(70));
      await this.runPRWriter();

      console.log('\n' + '='.repeat(70));
      console.log('✅ PIPELINE COMPLETED SUCCESSFULLY');
      console.log('='.repeat(70) + '\n');
      this.displayResults();
    } catch (error) {
      console.log('\n' + '='.repeat(70));
      console.error('❌ PIPELINE FAILED');
      console.log('='.repeat(70));
      console.error(`Error: ${(error as Error).message}`);
      if ((error as Error).stack) {
        console.error('\nStack trace:');
        console.error((error as Error).stack);
      }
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
