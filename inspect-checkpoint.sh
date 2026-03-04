#!/bin/bash
# Quick script to inspect the current checkpoint

CHECKPOINT_FILE=".pipeline-checkpoints/latest.json"

if [ ! -f "$CHECKPOINT_FILE" ]; then
    echo "❌ No checkpoint found"
    echo ""
    echo "Run the pipeline first:"
    echo "  npm run pipeline \"Your feature request\""
    exit 1
fi

echo "📂 Checkpoint found!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Extract key info using jq if available, otherwise use grep/sed
if command -v jq &> /dev/null; then
    STEP=$(jq -r '.step' "$CHECKPOINT_FILE")
    TIMESTAMP=$(jq -r '.timestamp' "$CHECKPOINT_FILE")
    FEATURE=$(jq -r '.context.featureRequest' "$CHECKPOINT_FILE")

    echo "⏩ Resume Point: $STEP"
    echo "🕒 Saved At: $TIMESTAMP"
    echo "📋 Feature: $FEATURE"
    echo ""

    echo "✅ Completed Steps:"
    case "$STEP" in
        "codegen") echo "  • Analyst (codebase analysis)" ;;
        "checkpoint") echo "  • Analyst\n  • Code Generation" ;;
        "apply") echo "  • Analyst\n  • Code Generation\n  • Human Approval" ;;
        "qa") echo "  • Analyst\n  • Code Generation\n  • Human Approval\n  • File Application" ;;
        "pr") echo "  • Analyst\n  • Code Generation\n  • Human Approval\n  • File Application\n  • QA Tests" ;;
    esac
    echo ""

    HAS_SPEC=$(jq -r 'if .context.spec then "yes" else "no" end' "$CHECKPOINT_FILE")
    BACKEND_COUNT=$(jq -r '.context.backendChanges | length' "$CHECKPOINT_FILE" 2>/dev/null || echo "0")
    FRONTEND_COUNT=$(jq -r '.context.frontendChanges | length' "$CHECKPOINT_FILE" 2>/dev/null || echo "0")

    echo "📊 Checkpoint Contains:"
    [ "$HAS_SPEC" = "yes" ] && echo "  ✓ Technical specification"
    [ "$BACKEND_COUNT" != "0" ] && [ "$BACKEND_COUNT" != "null" ] && echo "  ✓ $BACKEND_COUNT backend file changes"
    [ "$FRONTEND_COUNT" != "0" ] && [ "$FRONTEND_COUNT" != "null" ] && echo "  ✓ $FRONTEND_COUNT frontend file changes"

    echo ""
    echo "🔄 Resume Commands:"
    echo "  npm run pipeline:resume        # Resume from $STEP"
    case "$STEP" in
        "apply"|"qa"|"pr")
            echo "  npm run pipeline:qa            # Resume from QA"
            echo "  npm run pipeline:pr            # Resume from PR generation"
            ;;
    esac

else
    # Fallback without jq
    echo "Step: $(grep '"step"' "$CHECKPOINT_FILE" | head -1 | cut -d'"' -f4)"
    echo "Timestamp: $(grep '"timestamp"' "$CHECKPOINT_FILE" | cut -d'"' -f4)"
    echo ""
    echo "💡 Install 'jq' for better checkpoint inspection:"
    echo "   sudo apt install jq  # Ubuntu/Debian"
    echo "   brew install jq      # macOS"
    echo ""
    echo "Or view the full checkpoint:"
    echo "   cat $CHECKPOINT_FILE | less"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
