# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A proof-of-concept multi-agent pipeline that automates full-stack feature delivery using Claude AI agents. Takes plain-English feature requests and produces complete backend (Java/Spring Boot) and frontend (React/TypeScript) implementations with automated testing and PR generation.

## Running the Pipeline

```bash
export ANTHROPIC_API_KEY=sk-ant-...
npm run pipeline "Add a due date field to todos"
```

The pipeline will pause at human checkpoints before writing any files to disk.

### Resume After Failure

If the pipeline fails mid-run, you can resume from the last checkpoint:

```bash
# Resume from last saved checkpoint
npm run pipeline:resume

# Resume from specific step
npm run pipeline:qa      # Resume from QA step
npm run pipeline:pr      # Resume from PR generation
npm run pipeline --resume --from <step>  # Custom resume point
```

This saves time and API costs by reusing completed work. See `RESUME.md` for details.

### Verbose Logging

The pipeline includes detailed logging that shows:
- Each step's progress (STEP 1/5, 2/5, etc.)
- API calls to Claude with token usage
- Every tool call (read_file, write_file, etc.) with inputs and outputs
- Agent reasoning and responses
- File operation results
- Test execution status

This makes debugging easy and lets you understand exactly what each agent is doing at every step.

## Agent Architecture

The system uses a **shared state pattern** via `PipelineContext` - agents never call each other directly. The orchestrator (`orchestrator.ts`) sequences all agents and enforces checkpoints.

### Agent Flow

1. **analyst.ts** (Sonnet 4.6) - Analyzes codebase and generates `TechnicalSpec` JSON
2. **backend-agent.ts** + **frontend-agent.ts** (Sonnet 4.6) - Run in parallel, consume spec, produce `FileChange[]`
3. **qa-agent.ts** (Sonnet 4.6) - Runs tests and validates consistency, produces `QAReport`
4. **pr-writer.ts** (Haiku 4.5) - Synthesizes PR description from all prior outputs

### Tools Available to Agents

- `read_file` - Read files from target application
- `list_files` - List directory contents
- `write_file` - Generate file changes (queued until checkpoint approval)
- `run_backend_tests` - Execute Spring Boot tests
- `run_typecheck` - Run TypeScript type checking

## Target Application Stack

The pipeline generates code for a todo application with:

- **Backend**: Spring Boot 3.4, Java 21, JPA, H2 database, Lombok
- **Frontend**: React 19, Vite, Tailwind v4, TypeScript
- **API**: Full CRUD at `/api/todos` (GET/POST/PUT/DELETE)
- **Auth**: Basic Auth (admin/password)

## Tech Stack (Pipeline)

- TypeScript + `@anthropic-ai/sdk` + `ts-node`
- Agents use Claude Sonnet 4.6 (except PR writer uses Haiku 4.5)

## Project Structure

```
src/
├── pipeline/
│   ├── orchestrator.ts      # Main entry point, coordinates all agents
│   ├── analyst.ts           # Analyzes codebase → TechnicalSpec
│   ├── backend-agent.ts     # Generates Java/Spring Boot code
│   ├── frontend-agent.ts    # Generates React/TypeScript code
│   ├── qa-agent.ts          # Runs tests and validation
│   └── pr-writer.ts         # Creates PR description
├── tools/
│   ├── agent-wrapper.ts     # Claude API interaction wrapper
│   ├── file-tools.ts        # File read/write operations
│   └── test-tools.ts        # Test execution (Maven, TypeScript)
└── types/
    ├── pipeline.ts          # Core types (PipelineContext, TechnicalSpec, etc.)
    └── tools.ts             # Tool definitions for Claude

target-app/
├── backend/                 # Spring Boot todo application
│   └── src/main/java/com/example/todo/
│       ├── entity/          # JPA entities
│       ├── repository/      # Spring Data repositories
│       ├── service/         # Business logic
│       ├── controller/      # REST controllers
│       ├── dto/             # Data transfer objects
│       └── config/          # Security and app configuration
└── frontend/                # React todo application
    └── src/
        ├── components/      # React components
        ├── hooks/           # Custom React hooks
        ├── api/             # API client functions
        └── types/           # TypeScript type definitions
```

## Common Commands

```bash
# Setup project
./setup.sh  # or setup.ps1 on Windows

# Run pipeline
npm run pipeline "Feature description"

# Build pipeline
npm run build

# Test backend
npm run test:backend
# or: cd target-app/backend && ./mvnw test

# Test frontend
npm run test:frontend
# or: cd target-app/frontend && npm run typecheck

# Run target app
npm run dev:backend    # Start Spring Boot on :8080
npm run dev:frontend   # Start React on :5173
```

## Extending the Pipeline

### Adding New Tools for Agents

1. Define the tool schema in `src/types/tools.ts`
2. Implement the tool handler in `src/tools/agent-wrapper.ts` (in `executeTool()`)
3. Add the tool to the appropriate agent's tool list

### Modifying Agent Behavior

Each agent has a system prompt that defines its role and output format. Update these prompts to change agent behavior:
- `ANALYST_SYSTEM_PROMPT` - How codebase is analyzed
- `BACKEND_SYSTEM_PROMPT` - Backend code generation patterns
- `FRONTEND_SYSTEM_PROMPT` - Frontend code generation patterns
- `QA_SYSTEM_PROMPT` - Test validation criteria
- `PR_WRITER_SYSTEM_PROMPT` - PR description format

### Key Patterns

**Shared State**: All agents communicate through `PipelineContext`. Each agent receives context, performs its task, and updates the context. No direct agent-to-agent communication.

**Tool-based Architecture**: Agents interact with the codebase exclusively through tools (`read_file`, `write_file`, etc.). This makes the system auditable and safe.

**Human-in-the-Loop**: The orchestrator pauses before applying file changes, showing all proposed modifications for human approval.

## Backend Code Conventions

- Use Lombok annotations: `@Data`, `@Entity`, `@Service`, `@Repository`, `@RequiredArgsConstructor`
- DTOs for all request/response bodies
- Service layer contains business logic
- Controllers are thin, delegate to services
- Use Spring Data JPA repository pattern
- Package structure: `com.example.todo.{entity|repository|service|controller|dto|config}`

## Frontend Code Conventions

- Functional components with hooks
- Custom hooks for data fetching (`useTodos`)
- Separate API layer (`src/api/`)
- TypeScript for all files
- Tailwind CSS for styling
- Props interfaces defined inline or in component file
