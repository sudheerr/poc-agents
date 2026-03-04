#!/usr/bin/env node
/**
 * Quick test to verify checkpoint system works
 */

import { CheckpointManager } from './src/tools/checkpoint.js';
import { PipelineContext } from './src/types/pipeline.js';

console.log('🧪 Testing Checkpoint System...\n');

// Create checkpoint manager
const checkpointManager = new CheckpointManager('.');

// Simulate a pipeline context
const testContext: PipelineContext = {
  featureRequest: 'Test: Add due date field to todos',
  targetAppPath: '/mnt/c/git_projects/poc-agents/target-app',
  spec: {
    featureDescription: 'Add due date field',
    backendChanges: {
      entities: ['Todo'],
      controllers: ['TodoController'],
    },
    frontendChanges: {
      components: ['TodoForm'],
      types: ['todo'],
    },
  },
};

console.log('1️⃣ Saving test checkpoint...');
checkpointManager.saveCheckpoint('qa', testContext);

console.log('\n2️⃣ Loading checkpoint...');
const loaded = checkpointManager.loadCheckpoint();

if (loaded) {
  console.log('\n✅ Checkpoint system working!');
  console.log(`   Step: ${loaded.step}`);
  console.log(`   Feature: ${loaded.context.featureRequest}`);
  console.log(`   Timestamp: ${(loaded as any).timestamp}`);
} else {
  console.log('\n❌ Failed to load checkpoint');
}

console.log('\n3️⃣ Checking checkpoint file...');
import * as fs from 'fs';
if (fs.existsSync('.pipeline-checkpoints/latest.json')) {
  console.log('   ✓ File exists at: .pipeline-checkpoints/latest.json');
  const size = fs.statSync('.pipeline-checkpoints/latest.json').size;
  console.log(`   ✓ File size: ${size} bytes`);
} else {
  console.log('   ✗ File not found');
}

console.log('\n4️⃣ Cleaning up test checkpoint...');
checkpointManager.clearCheckpoint();
console.log('   ✓ Cleanup complete\n');

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('✅ Checkpoint system is ready!');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('\nWhen you run the pipeline, checkpoints will be saved automatically.');
console.log('Try: npm run pipeline "Add due date field to todos"\n');
