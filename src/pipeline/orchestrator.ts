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
    console.log('\n🚀 Starting Multi-Agent Pipeline');
    console.log(`📋 Feature Request: ${this.context.featureRequest}\n`);

    try {
      // Step 1: Analyst
      await this.runAnalyst();

      // Step 2: Backend and Frontend agents (parallel)
      await this.runCodeGenerators();

      // Human checkpoint
      await this.humanCheckpoint();

      // Step 3: Apply changes
      this.applyChanges();

      // Step 4: QA
      await this.runQA();

      // Step 5: PR Writer
      await this.runPRWriter();

      console.log('\n✅ Pipeline completed successfully!\n');
      this.displayResults();
    } catch (error) {
      console.error('\n❌ Pipeline failed:', (error as Error).message);
      process.exit(1);
    }
  }

  private async runAnalyst(): Promise<void> {
    const agentWrapper = new AgentWrapper(this.apiKey, this.targetAppPath);
    const analyst = new AnalystAgent(agentWrapper);

    const result = await analyst.analyze(this.context.featureRequest);
    if (!result.success || !result.data) {
      throw new Error('Analyst failed to generate specification');
    }

    this.context.spec = result.data;
  }

  private async runCodeGenerators(): Promise<void> {
    if (!this.context.spec) {
      throw new Error('No specification available');
    }

    const agentWrapper = new AgentWrapper(this.apiKey, this.targetAppPath);

    // Run backend and frontend agents in parallel
    const [backendResult, frontendResult] = await Promise.all([
      new BackendAgent(agentWrapper).generateCode(this.context.spec),
      new FrontendAgent(agentWrapper).generateCode(this.context.spec),
    ]);

    if (!backendResult.success || !backendResult.data) {
      throw new Error('Backend agent failed');
    }
    if (!frontendResult.success || !frontendResult.data) {
      throw new Error('Frontend agent failed');
    }

    this.context.backendChanges = backendResult.data;
    this.context.frontendChanges = frontendResult.data;
  }

  private async humanCheckpoint(): Promise<void> {
    console.log('\n⏸️  HUMAN CHECKPOINT');
    console.log('='.repeat(60));
    console.log('\n📊 Proposed Changes:\n');

    const allChanges = [
      ...(this.context.backendChanges || []).map((c) => ({ ...c, type: 'backend' })),
      ...(this.context.frontendChanges || []).map((c) => ({ ...c, type: 'frontend' })),
    ];

    for (const change of allChanges) {
      console.log(`[${change.type.toUpperCase()}] ${change.operation} ${change.path}`);
      console.log(`  Reason: ${change.reason}\n`);
    }

    console.log('='.repeat(60));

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
    const fileTools = new FileTools(this.targetAppPath);

    const backendChanges = (this.context.backendChanges || []).map((c) => ({
      ...c,
      path: `backend/${c.path}`,
    }));

    const frontendChanges = (this.context.frontendChanges || []).map((c) => ({
      ...c,
      path: `frontend/${c.path}`,
    }));

    fileTools.applyFileChanges([...backendChanges, ...frontendChanges]);
  }

  private async runQA(): Promise<void> {
    const agentWrapper = new AgentWrapper(this.apiKey, this.targetAppPath);
    const qaAgent = new QAAgent(agentWrapper);

    const result = await qaAgent.runTests();
    if (!result.success || !result.data) {
      throw new Error('QA agent failed');
    }

    this.context.qaReport = result.data;
  }

  private async runPRWriter(): Promise<void> {
    const prWriter = new PRWriter(this.apiKey);

    const result = await prWriter.generatePR(this.context);
    if (!result.success || !result.data) {
      throw new Error('PR writer failed');
    }

    this.context.prDescription = result.data;
  }

  private displayResults(): void {
    console.log('='.repeat(60));
    console.log('📄 PULL REQUEST DESCRIPTION');
    console.log('='.repeat(60));
    console.log('\n' + this.context.prDescription + '\n');
    console.log('='.repeat(60));

    if (this.context.qaReport && this.context.qaReport.issues.length > 0) {
      console.log('\n⚠️  QA Issues Found:');
      this.context.qaReport.issues.forEach((issue) => console.log(`  - ${issue}`));
    }
  }
}

// Run the orchestrator
const orchestrator = new Orchestrator();
orchestrator.run().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
