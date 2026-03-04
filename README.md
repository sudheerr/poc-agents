Purpose: A proof-of-concept multi-agent pipeline that automates full-stack feature delivery using Claude AI agents.



  ---
What It Does



Takes a plain-English feature request and automatically:
1. Analyzes the codebase (analyst.ts)
2. Generates backend (Java) and frontend (React/TS) file changes in parallel
3. Runs tests and validates consistency (qa-agent.ts)
4. Writes a PR description (pr-writer.ts)



Human checkpoints pause execution before any file writes.



  ---
Target App



React 19 + Spring Boot 3.4 + H2 todo app with full CRUD (GET/POST/PUT/DELETE /api/todos), Basic Auth (admin/password), Tailwind v4.



  ---
Agent Architecture



┌───────────────────┬────────────┬────────────────────────────────────────────┐
│       Agent       │   Model    │                    Role                    │
├───────────────────┼────────────┼────────────────────────────────────────────┤
│ analyst.ts        │ Sonnet 4.6 │ Reads codebase → TechnicalSpec JSON        │
├───────────────────┼────────────┼────────────────────────────────────────────┤
│ backend-agent.ts  │ Sonnet 4.6 │ Spec → Java FileChange[]                   │
├───────────────────┼────────────┼────────────────────────────────────────────┤
│ frontend-agent.ts │ Sonnet 4.6 │ Spec → React/TS FileChange[]               │
├───────────────────┼────────────┼────────────────────────────────────────────┤
│ qa-agent.ts       │ Sonnet 4.6 │ Runs tests → QAReport                      │
├───────────────────┼────────────┼────────────────────────────────────────────┤
│ pr-writer.ts      │ Haiku 4.5  │ Synthesizes PR markdown                    │
├───────────────────┼────────────┼────────────────────────────────────────────┤
│ orchestrator.ts   │ —          │ Sequences all agents, enforces checkpoints │
└───────────────────┴────────────┴────────────────────────────────────────────┘



Key pattern: Agents share state via PipelineContext — they never call each other directly.



  ---
Tech Stack



- Pipeline: TypeScript + @anthropic-ai/sdk + ts-node
- Backend: Spring Boot 3.4, Java 21, JPA, H2, Lombok
- Frontend: React 19, Vite, Tailwind v4, TypeScript
- Tools exposed to agents: read_file, list_files, write_file, run_backend_tests, run_typecheck



  ---
Setup

**Prerequisites:**
- Node.js (v18 or higher)
- Maven (for generating Maven wrapper)
- Java 21

```bash
# Run setup script (generates Maven wrapper, installs all dependencies)
./setup.sh         # Linux/Mac
# or
.\setup.ps1        # Windows

# Set your Anthropic API key
export ANTHROPIC_API_KEY=sk-ant-...
```

**Note:** Maven wrapper (mvnw) is generated automatically by the setup script. If setup fails, ensure Maven is installed on your system.

  ---
Run the Pipeline

```bash
npm run pipeline "Add a due date field to todos"
```

The pipeline will:
1. Analyze the codebase and generate a technical spec
2. Generate backend and frontend code changes (in parallel)
3. Show you the proposed changes and ask for approval
4. Apply changes after approval
5. Run tests
6. Generate a PR description

**If the pipeline fails**, you can resume from where it left off:

```bash
# Resume from last checkpoint
npm run pipeline:resume

# Resume from specific step (e.g., QA)
npm run pipeline:qa
```

See [RESUME.md](RESUME.md) for details on the checkpoint/resume feature.

  ---
Run the Target App Manually

```bash
# Start backend (http://localhost:8080)
cd target-app/backend
./mvnw spring-boot:run

# Start frontend (http://localhost:5173)
cd target-app/frontend
npm run dev
```

Login credentials: `admin` / `password`