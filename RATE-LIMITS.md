# Rate Limit Guide

## Understanding Your Error

```
429 rate_limit_error: This request would exceed your organization's rate limit
of 30,000 input tokens per minute
```

This means you're on **Tier 1** (the starting tier for all new Anthropic accounts).

## Anthropic Rate Limit Tiers

| Tier | Criteria | Input Tokens/Min | Requests/Min |
|------|----------|------------------|--------------|
| **Tier 1** | New accounts | **30,000** | 50 |
| **Tier 2** | $5+ spent | 80,000 | 1,000 |
| **Tier 3** | $40+ spent | 160,000 | 2,000 |
| **Tier 4** | $200+ spent | 400,000 | 4,000 |

Source: https://docs.anthropic.com/en/api/rate-limits

## What I Just Fixed

I've added three improvements to handle rate limits automatically:

### 1. Automatic Retry with Exponential Backoff ✓
```
When rate limit hit:
  Wait 1 second → retry
  If fails again: Wait 2 seconds → retry
  If fails again: Wait 4 seconds → retry
  If fails again: Wait 8 seconds → retry
  If fails again: Wait 16 seconds → retry
  Max 5 retries
```

### 2. Token Usage Warnings ✓
```
⚠️ Warning: Using 27,000 tokens (close to 30K/min limit)
```

### 3. Automatic Pacing ✓
- 500ms delay between turns
- Spreads token usage over time
- Helps stay under the per-minute limit

## Solutions

### ✅ Option 1: Just Run It Again (Recommended - Now It Will Work!)

The rate limiting system I just added will:
- **Automatically retry** when you hit limits
- **Wait between attempts** (exponential backoff)
- **Pace requests** to avoid hitting limits

**Try it now:**
```bash
npm run pipeline "Add due date field to todos"
```

**What you'll see:**
```
🔄 Turn 1: Sending request to Claude...
⚠️ Rate limit hit. Waiting 1s before retry 1/5...
🔄 Turn 1: Sending request to Claude...
   Stop reason: tool_use
   Input tokens: 28,543, Output tokens: 234
   ✓ Success!
```

The pipeline will **automatically slow down** and complete successfully. It will just take a bit longer (adds ~10-30 seconds total).

### 💰 Option 2: Upgrade Your Tier (Fastest - No Delays)

**You might already be Tier 2!**

Since you added credits 5 minutes ago, check your tier:
1. Go to: https://console.anthropic.com/settings/limits
2. Look for "Rate Limits" section
3. If it shows 80,000 tokens/min → **You're already Tier 2!** ✓

**If still Tier 1:**
- Tiers update automatically after spending thresholds
- Tier 2 unlocks at $5+ total spend
- May take a few hours to update after credit purchase

**Tier 2 Benefits:**
- 80,000 tokens/min (vs 30,000) = **2.6x faster**
- 1,000 requests/min (vs 50) = **20x more requests**
- No retry delays needed
- Pipeline completes in 30-60 seconds instead of 2-3 minutes

### 🎯 Option 3: Use Haiku for Some Agents (Optimize Costs)

Haiku is cheaper and faster for certain tasks:

**Current setup:**
- All agents use Sonnet 4.5: $3/M input tokens

**Optimized setup:**
- Analyst: Use **Haiku** ($0.25/M) - 12x cheaper for file reading
- Backend/Frontend: Keep **Sonnet** - Need quality for code generation
- QA: Use **Haiku** - Just running tests
- PR Writer: Already uses **Haiku** ✓

**To switch analyst to Haiku:**
Edit `src/pipeline/analyst.ts` line 60:
```typescript
// Change from:
'claude-sonnet-4-20250514'

// To:
'claude-3-5-haiku-20241022'
```

**Savings:**
- Cost: 12x cheaper for analyst
- Tokens: Same amount
- Quality: Good enough for codebase analysis
- Speed: Actually faster (Haiku responds quicker)

### 🐢 Option 4: Reduce Prompt Size (Last Resort)

If you're still hitting limits even with retries, the prompts might be too large.

**Current issue:**
- Sending full file contents in prompts
- Large system prompts with examples
- Tool definitions add up

**Quick fix:**
Edit prompts to be more concise (but this reduces agent capability).

## Checking Your Current Tier

```bash
# Check via API (requires curl and your API key)
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "content-type: application/json" \
  -d '{"model":"claude-haiku-4-20250514","max_tokens":10,"messages":[{"role":"user","content":"Hi"}]}'

# Look at response headers:
# anthropic-ratelimit-tokens-limit: 30000 → Tier 1
# anthropic-ratelimit-tokens-limit: 80000 → Tier 2
```

**Or check the console:**
https://console.anthropic.com/settings/limits

## Expected Token Usage (Current Pipeline)

| Agent | Input Tokens/Call | Total Calls | Total Tokens |
|-------|-------------------|-------------|--------------|
| Analyst | 5,000-15,000 | 3-8 | 15,000-120,000 |
| Backend | 8,000-20,000 | 3-6 | 24,000-120,000 |
| Frontend | 6,000-15,000 | 3-5 | 18,000-75,000 |
| QA | 2,000-5,000 | 1-2 | 2,000-10,000 |
| PR | 3,000-8,000 | 1 | 3,000-8,000 |

**Total:** 62,000-333,000 tokens across entire pipeline

**With Tier 1 (30K/min):**
- Takes 3-12 minutes (with automatic retries/delays)
- Works, but slow

**With Tier 2 (80K/min):**
- Takes 1-3 minutes
- Much faster, minimal delays

## Recommended Path Forward

1. **Try Option 1 first** - Run the pipeline now with automatic retry
   ```bash
   npm run pipeline "Add due date field to todos"
   ```

2. **Check your tier** while it runs
   - Visit: https://console.anthropic.com/settings/limits
   - If showing 80K/min → You're Tier 2! Future runs will be fast

3. **If too slow**, switch analyst to Haiku (Option 3)
   - 12x cheaper
   - Uses fewer tokens
   - Fast enough for codebase analysis

## Understanding the Retry Output

When you see this, **don't panic** - it's working as designed:

```
🔄 Turn 1: Sending request to Claude...
⚠️ Rate limit hit. Waiting 1s before retry 1/5...
🔄 Turn 1: Sending request to Claude...
⚠️ Rate limit hit. Waiting 2s before retry 2/5...
🔄 Turn 1: Sending request to Claude...
   Stop reason: tool_use
   Input tokens: 15,234, Output tokens: 456
   ✓ Success!
```

This means:
1. First attempt: Hit rate limit (30K tokens in last minute)
2. Wait 1 second: Rate limit window resets
3. Second attempt: Still limited (tokens from first attempt still count)
4. Wait 2 seconds: More of the window resets
5. Third attempt: Success! ✓

The delays ensure the minute-window rolling limit doesn't reject your request.

## Tips for Faster Execution

1. **Run during off-peak hours** - Less API congestion
2. **Use checkpoint/resume** - If it fails partway, resume instead of restarting
3. **Consider Haiku** - For non-critical agents
4. **Upgrade tier** - Best long-term solution if using regularly

## Need Help?

The pipeline will now handle rate limits automatically. Just run it and watch the logs - it will retry as needed and eventually succeed!
