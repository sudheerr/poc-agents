# Pipeline Resume Feature

The pipeline now supports resuming from checkpoints when a run fails or is interrupted. This saves time and API costs by reusing previous work.

## How It Works

The pipeline automatically saves checkpoints after each major step:
1. After codebase analysis (analyst)
2. After code generation (codegen)
3. After human approval (checkpoint)
4. After applying changes (apply)
5. After QA testing (qa)

If the pipeline fails, you can resume from the last successful checkpoint.

## Usage

### Resume from Last Checkpoint

```bash
npm run pipeline:resume
```

This will:
- Load the last saved checkpoint
- Skip all completed steps
- Resume from where it failed

### Resume from Specific Step

```bash
# Resume from QA step (if files already applied)
npm run pipeline:qa

# Resume from PR generation (if QA passed)
npm run pipeline:pr

# Or use the full command
npm run pipeline --resume --from qa
```

## Available Steps

- `analyst` - Codebase analysis
- `codegen` - Code generation (backend + frontend)
- `checkpoint` - Human review
- `apply` - Apply file changes
- `qa` - Quality assurance (tests)
- `pr` - PR description generation

## Example Scenario

Your pipeline fails during QA because tests aren't passing:

```bash
# Initial run
npm run pipeline "Add due date field to todos"
# ... fails at Step 5: QA

# Fix the test issues manually in target-app/
# Then resume from QA:
npm run pipeline:qa
# Skips steps 1-4, runs QA and PR generation
```

## Checkpoint Location

Checkpoints are saved in `.pipeline-checkpoints/latest.json` and contain:
- The feature request
- Technical specification
- Generated file changes
- QA results (if completed)
- PR description (if completed)

## Clearing Checkpoints

Checkpoints are automatically cleared when:
- A new pipeline run starts (not in resume mode)
- The pipeline completes successfully

To manually clear:
```bash
rm -rf .pipeline-checkpoints/
```

## Tips

1. **After Manual Fixes**: If you manually fix code after a failure, resume from the next logical step
2. **API Cost Savings**: Resuming skips expensive LLM calls for completed steps
3. **Iterative Development**: Make changes and re-run just QA/PR steps without regenerating code
4. **Checkpoint Visibility**: The checkpoint file is human-readable JSON - you can inspect it

## When to Use Full Restart

Start fresh (not resume) when:
- You want to change the feature request
- You need different code generation
- The checkpoint is from an old/different feature
