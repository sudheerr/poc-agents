/**
 * Checkpoint management for pipeline resumption
 */

import * as fs from 'fs';
import * as path from 'path';
import { PipelineContext } from '../types/pipeline';

const CHECKPOINT_DIR = '.pipeline-checkpoints';
const CHECKPOINT_FILE = 'latest.json';

export class CheckpointManager {
  private checkpointPath: string;

  constructor(private projectRoot: string) {
    this.checkpointPath = path.join(projectRoot, CHECKPOINT_DIR);
  }

  saveCheckpoint(step: string, context: PipelineContext): void {
    if (!fs.existsSync(this.checkpointPath)) {
      fs.mkdirSync(this.checkpointPath, { recursive: true });
    }

    const checkpoint = {
      step,
      timestamp: new Date().toISOString(),
      context,
    };

    const filePath = path.join(this.checkpointPath, CHECKPOINT_FILE);
    fs.writeFileSync(filePath, JSON.stringify(checkpoint, null, 2));
    console.log(`💾 Checkpoint saved at step: ${step}`);
  }

  loadCheckpoint(): { step: string; context: PipelineContext } | null {
    const filePath = path.join(this.checkpointPath, CHECKPOINT_FILE);

    if (!fs.existsSync(filePath)) {
      return null;
    }

    try {
      const data = fs.readFileSync(filePath, 'utf-8');
      const checkpoint = JSON.parse(data);
      console.log(`📂 Checkpoint loaded from: ${checkpoint.step} (${checkpoint.timestamp})`);
      return checkpoint;
    } catch (error) {
      console.error('Failed to load checkpoint:', (error as Error).message);
      return null;
    }
  }

  clearCheckpoint(): void {
    const filePath = path.join(this.checkpointPath, CHECKPOINT_FILE);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log('🗑️  Checkpoint cleared');
    }
  }

  hasCheckpoint(): boolean {
    const filePath = path.join(this.checkpointPath, CHECKPOINT_FILE);
    return fs.existsSync(filePath);
  }
}
