# How Tools Work in the Multi-Agent Pipeline

## The Confusion

You see this:
```typescript
const READ_FILE_TOOL = {
  name: 'read_file',
  description: 'Read the contents of a file...',
  input_schema: { ... }
};
```

And wonder: **"This is just JSON... how does it actually READ files?"**

## The Answer

The tool definitions are **NOT executables** - they're **instructions for Claude**!

Here's the complete flow:

```
┌─────────────────────────────────────────────────────────────────┐
│ Step 1: We Send Tool Definitions to Claude (JSON Schema)        │
│                                                                  │
│  const tools = [READ_FILE_TOOL, LIST_FILES_TOOL];              │
│                                                                  │
│  anthropic.messages.create({                                    │
│    model: 'claude-sonnet-4-20250514',                          │
│    tools: tools,  ← Claude learns what tools exist              │
│    messages: [...]                                              │
│  });                                                            │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ Step 2: Claude Decides to Use a Tool                            │
│                                                                  │
│  Claude thinks: "I need to read Todo.java to understand it"    │
│                                                                  │
│  Claude responds with:                                          │
│  {                                                              │
│    type: 'tool_use',                                           │
│    name: 'read_file',  ← Which tool                            │
│    input: {                                                     │
│      path: 'src/.../Todo.java'  ← What parameters             │
│    }                                                            │
│  }                                                              │
│                                                                  │
│  NOTE: Claude doesn't execute anything!                         │
│        It just REQUESTS the tool be used                        │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ Step 3: Our Code Executes the ACTUAL Function                   │
│                                                                  │
│  agent-wrapper.ts receives Claude's tool request:               │
│                                                                  │
│  executeTool('read_file', { path: 'src/.../Todo.java' })       │
│                           ↓                                     │
│  switch (toolName) {                                            │
│    case 'read_file':                                           │
│      return {                                                   │
│        content: this.fileTools.readFile(input.path)            │
│      };              ↑                                          │
│                      └── ACTUAL NodeJS function!                │
│  }                                                              │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ Step 4: NodeJS Executes Real File Operation                     │
│                                                                  │
│  file-tools.ts:                                                 │
│                                                                  │
│  readFile(relativePath: string): string {                      │
│    const fullPath = path.join(targetAppPath, relativePath);   │
│    return fs.readFileSync(fullPath, 'utf-8');  ← Real I/O!     │
│  }                                                              │
│                                                                  │
│  This uses NodeJS built-in modules:                            │
│  - fs (filesystem)                                              │
│  - path (path manipulation)                                     │
└─────────────────────────────────────────────────────────────────┘
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│ Step 5: Send Result Back to Claude                              │
│                                                                  │
│  We send back:                                                  │
│  {                                                              │
│    type: 'tool_result',                                        │
│    content: "package com.example.todo..."  ← File contents      │
│  }                                                              │
│                                                                  │
│  Claude receives this and continues reasoning                   │
└─────────────────────────────────────────────────────────────────┘
```

## The Two Parts of Each Tool

### Part 1: Tool Definition (JSON Schema) - "The Menu"

**Location:** `src/types/tools.ts`

```typescript
export const READ_FILE_TOOL = {
  name: 'read_file',  // ← Claude uses this name to call it
  description: 'Read the contents of a file from the target application',
  input_schema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Path to the file relative to target application root',
      },
    },
    required: ['path'],
  },
};
```

**Purpose:**
- Tells Claude this tool exists
- Explains what it does
- Defines what parameters it needs
- Like a restaurant menu - describes what's available

**What it does:** NOTHING! It's just documentation.

### Part 2: Tool Implementation (NodeJS Code) - "The Kitchen"

**Location:** `src/tools/agent-wrapper.ts` (orchestrator)

```typescript
private async executeTool(toolName: string, input: any): Promise<any> {
  switch (toolName) {
    case 'read_file':
      // THIS is where the actual work happens!
      return { content: this.fileTools.readFile(input.path) };
    // ...
  }
}
```

**Location:** `src/tools/file-tools.ts` (actual implementation)

```typescript
readFile(relativePath: string): string {
  const fullPath = path.join(this.targetAppPath, relativePath);
  return fs.readFileSync(fullPath, 'utf-8');  // ← Real file I/O
}
```

**Purpose:**
- Actually reads the file from disk
- Uses NodeJS built-in `fs` module
- Returns the content
- Like the kitchen - does the actual work

## Complete Example: Read File Tool

Let's trace a complete example:

### 1. Tool Definition Sent to Claude

```typescript
// In agent-wrapper.ts when calling Claude:
await this.anthropic.messages.create({
  model: 'claude-sonnet-4-20250514',
  tools: [
    {
      name: 'read_file',
      description: 'Read the contents of a file from the target application',
      input_schema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Path to the file' }
        }
      }
    }
  ],
  messages: [{ role: 'user', content: 'Analyze the Todo entity' }]
});
```

### 2. Claude's Response (Decides to Use Tool)

```json
{
  "content": [
    {
      "type": "text",
      "text": "I need to read the Todo entity to understand its structure."
    },
    {
      "type": "tool_use",
      "id": "toolu_01A2B3C4D5",
      "name": "read_file",
      "input": {
        "path": "src/main/java/com/example/todo/entity/Todo.java"
      }
    }
  ],
  "stop_reason": "tool_use"
}
```

### 3. Our Code Receives This and Routes to Handler

```typescript
// agent-wrapper.ts
const toolUseBlock = response.content.find(c => c.type === 'tool_use');

// Extract the request
const toolName = toolUseBlock.name;  // 'read_file'
const input = toolUseBlock.input;     // { path: 'src/.../Todo.java' }

// Execute the ACTUAL function
const result = await this.executeTool(toolName, input);
```

### 4. Execute Tool Routes to Real Implementation

```typescript
// agent-wrapper.ts - executeTool()
private async executeTool(toolName: string, input: any): Promise<any> {
  switch (toolName) {
    case 'read_file':
      console.log(`📖 Reading: ${input.path}`);
      const content = this.fileTools.readFile(input.path);
      return { content };
  }
}
```

### 5. File Tools Performs Actual I/O

```typescript
// file-tools.ts
readFile(relativePath: string): string {
  const fullPath = path.join(this.targetAppPath, relativePath);
  // THIS is the actual file read using NodeJS!
  return fs.readFileSync(fullPath, 'utf-8');
}
```

This uses NodeJS built-in modules:
- `fs` - Node's filesystem module (reads files from disk)
- `path` - Node's path manipulation module

### 6. Result Sent Back to Claude

```typescript
// agent-wrapper.ts
toolResultContent.push({
  type: 'tool_result',
  tool_use_id: 'toolu_01A2B3C4D5',
  content: JSON.stringify({
    content: "package com.example.todo.entity;\n\nimport jakarta.persistence.*;\n..."
  })
});

// Send back to Claude
await this.anthropic.messages.create({
  messages: [...previousMessages, {
    role: 'user',
    content: toolResultContent
  }]
});
```

### 7. Claude Continues with the Result

```json
{
  "content": [
    {
      "type": "text",
      "text": "I can see the Todo entity has these fields: id, title, description, completed. Now I'll check the controller..."
    },
    {
      "type": "tool_use",
      "name": "read_file",
      "input": { "path": "src/.../TodoController.java" }
    }
  ]
}
```

## All Tools and Their Implementations

| Tool Name | Definition | Implementation | What It Actually Does |
|-----------|-----------|----------------|----------------------|
| `read_file` | `src/types/tools.ts` | `src/tools/file-tools.ts` | `fs.readFileSync()` - Reads file from disk |
| `list_files` | `src/types/tools.ts` | `src/tools/file-tools.ts` | `fs.readdirSync()` - Lists directory contents |
| `write_file` | `src/types/tools.ts` | `src/tools/file-tools.ts` | `fs.writeFileSync()` - Writes file to disk |
| `run_backend_tests` | `src/types/tools.ts` | `src/tools/test-tools.ts` | `execSync('./mvnw test')` - Runs Maven |
| `run_typecheck` | `src/types/tools.ts` | `src/tools/test-tools.ts` | `execSync('npm run typecheck')` - Runs npm |

## Key Insight: Claude is Stateless

**Important:** Claude has NO ACCESS to your filesystem!

```
Claude lives in Anthropic's servers (cloud)
  ↓
Cannot read your files
  ↓
Can only REQUEST that YOU read files
  ↓
You execute the request using NodeJS
  ↓
You send the result back to Claude
```

This is why we need the two-part system:
1. Tool definitions tell Claude what's possible
2. Our code actually executes the operations

## The Bridge: Agent Wrapper

The `agent-wrapper.ts` is the **bridge** between Claude's requests and actual execution:

```typescript
export class AgentWrapper {
  // Holds references to actual implementations
  private fileTools: FileTools;      // ← Has fs.readFile, etc.
  private testTools: TestTools;      // ← Has execSync, etc.

  async runAgent(...) {
    // 1. Send tools definitions to Claude
    const response = await this.anthropic.messages.create({
      tools: [READ_FILE_TOOL, LIST_FILES_TOOL, ...]
    });

    // 2. Claude decides to use a tool
    if (response.stop_reason === 'tool_use') {

      // 3. Execute the ACTUAL function
      const result = await this.executeTool(
        toolUse.name,
        toolUse.input
      );

      // 4. Send result back to Claude
      // ...
    }
  }

  private async executeTool(toolName: string, input: any) {
    // This is where JSON becomes actual code!
    switch (toolName) {
      case 'read_file':
        return { content: this.fileTools.readFile(input.path) };

      case 'run_backend_tests':
        return this.testTools.runBackendTests();

      // etc.
    }
  }
}
```

## Why This Architecture?

**Security:** Claude can't access your files directly - you control what it can do

**Flexibility:** You can implement tools however you want (NodeJS, Python, shell commands, API calls, etc.)

**Auditability:** Every tool call goes through your code - you can log, validate, or block

**Sandboxing:** Tools run in your environment with your permissions

## What Executes the NodeJS Code?

```
Your machine (WSL/Linux)
  ↓
NodeJS runtime (v18+)
  ↓
tsx (TypeScript executor)
  ↓
src/pipeline/orchestrator.ts (entry point)
  ↓
src/tools/agent-wrapper.ts (tool orchestrator)
  ↓
src/tools/file-tools.ts (actual implementations)
  ↓
NodeJS built-in modules (fs, path, child_process)
  ↓
Operating system (file I/O, process execution)
```

**None of this involves Claude!** Claude just tells us what to do, we do it locally.

## Adding a New Tool

To add a custom tool (e.g., "search_code"):

### 1. Define the tool (JSON schema)

```typescript
// src/types/tools.ts
export const SEARCH_CODE_TOOL = {
  name: 'search_code',
  description: 'Search for code patterns in the codebase',
  input_schema: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'Regex pattern to search' }
    },
    required: ['pattern']
  }
};
```

### 2. Implement the actual function

```typescript
// src/tools/file-tools.ts
searchCode(pattern: string): string[] {
  // Use ripgrep or grep
  const result = execSync(`rg "${pattern}" ${this.targetAppPath}`, {
    encoding: 'utf-8'
  });
  return result.split('\n');
}
```

### 3. Wire it up in the agent wrapper

```typescript
// src/tools/agent-wrapper.ts
private async executeTool(toolName: string, input: any) {
  switch (toolName) {
    // ... existing cases ...

    case 'search_code':
      return { results: this.fileTools.searchCode(input.pattern) };
  }
}
```

### 4. Give the tool to an agent

```typescript
// src/pipeline/analyst.ts
await this.agentWrapper.runAgent(
  systemPrompt,
  userPrompt,
  [READ_FILE_TOOL, LIST_FILES_TOOL, SEARCH_CODE_TOOL]  // ← Add it
);
```

Now Claude can use `search_code`!

## Summary

**Tool Definitions (JSON):**
- Just schemas/documentation
- Tell Claude what's available
- Located in: `src/types/tools.ts`

**Tool Implementations (NodeJS):**
- Actual code that executes
- Uses NodeJS built-in modules (fs, child_process, etc.)
- Located in: `src/tools/*.ts`

**The Bridge:**
- `agent-wrapper.ts` connects the two
- Receives Claude's requests
- Executes real code
- Returns results to Claude

**No Magic:** It's just NodeJS running on your machine, controlled by Claude's decisions.
