# Scout: system design

> **Note:** this is an early plan for a larger version with React and Fastify, which hasn't been built. The working app is in [`prototype/`](../../../prototype), and the [README](../../../README.md) describes it.

Status: approved by the project owner.

Labels: **[You]** was decided by the project owner. **[Call]** is a proposal that the owner can change.

## 1. Purpose

Enter a company name and website. AI agents work out what the company does and suggest projects that would help it. Pick one and explore how it would be built, end to end.

The project lives on GitHub to show **employers** that its author understands AI and can orchestrate several agents **[You]**. An employer should understand that within about two minutes.

### Goals

- Suggestions that are clearly about this company, each linked to real sentences on its site.
- Agent work that is visible: parallel work, rejections, retries and failures.
- A visual blueprint: frontend, backend, data flow, and a tech stack with reasons.
- An honest comparison between one prompt and the agents.
- Runs on a free model **[You]**.
- A web app **[You]** that also works well on phones **[Call]**.

### Not included

A native mobile app, accounts, a database, sharing or pitching, generating working code, a hosted service for new companies, and an agent framework.

### What would make it a failure

- Ideas that could fit any company.
- Invented quotes or results.
- A demo that breaks because a free limit ran out.
- Agents that exist only to make the diagram bigger.

## 2. Approaches considered

| Approach | Trade-off |
|---|---|
| **TypeScript, own orchestrator (chosen by the owner)** | Least to install and fully explainable, but no framework name to list |
| TypeScript + LangGraph | Recognizable name, but hides part of the logic |
| Python + LangGraph, React frontend | Best for Python-heavy jobs, but two languages to set up and test |

A native mobile app was also considered. The owner chose the web because an employer can open a link without installing anything.

## 3. The system at a glance

```text
 ON YOUR COMPUTER
┌────────────────────┐  start, pick, stop  ┌──────────────────────────────┐
│ React app          │ ──────────────────► │ Fastify server (127.0.0.1)   │
│                    │                     │                              │
│ start screen       │ ◄────────────────── │ orchestrator                 │
│ agent view         │  live event stream  │   ├─ agents ──► model client ┼─► Gemini
│ ideas, blueprint   │                     │   ├─ checks (plain code)     │
│ results            │                     │   └─ page reader ────────────┼─► company site
└────────────────────┘                     │ run store ──► runs/*.json    │
                                           └───────────────┬──────────────┘
                                                           │ you choose what to publish
 PUBLIC DEMO (GitHub Pages)                                ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ The same React app replaying saved runs. No server, key or model calls.  │
└──────────────────────────────────────────────────────────────────────────┘
```

**The central idea: a run is a list of events.** The server adds events, and one pure function turns them into what the screen shows. A live run and a saved example therefore use exactly the same interface code.

## 4. Technology

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, strict | One language; types shared by app and server |
| Frontend | React + Vite | Same foundation as Agenti |
| Backend | Fastify on Node 24 | Same as Agenti; Node runs the TypeScript directly |
| Validation | Zod | One schema gives the types, the model's output format and the runtime check |
| Model | Gemini through `@google/genai` | Has a free tier and structured output |
| Live updates | Server-Sent Events | Updates only flow one way, and browsers reconnect by themselves |
| HTML parsing | `cheerio` | Real pages are too messy for hand-written parsing |
| robots.txt | `robots-parser` | Its rules are easy to get wrong |
| Diagram | `@xyflow/react` | Already used in Agenti |
| Storage | JSON files | A run is one document; nothing needs a database |
| Tests | Vitest + Testing Library | Same as Agenti |

## 5. Repository

```text
scout/
├── README.md                 # video, diagram, results, setup
├── CLAUDE.md
├── .env.example              # GEMINI_API_KEY=, GEMINI_MODEL=, MAX_PARALLEL=3
├── .claude/agents/           # frontend, backend and server builders
├── shared/
│   ├── schemas.ts            # Zod schemas and their types
│   ├── events.ts             # event types
│   ├── runState.ts           # events → screen state (pure)
│   └── contracts.ts          # what engine and server need from each other
├── engine/src/               # BACKEND agent
│   ├── orchestrator.ts       # order, parallel work, retries, limits
│   ├── agents/               # one file each: prompt + schema
│   ├── checks.ts             # quotes and references (pure)
│   └── model.ts              # the only file that knows Gemini
├── server/src/               # SERVER agent
│   ├── index.ts, settings.ts # startup
│   ├── app.ts                # addresses and local-only checks
│   ├── download.ts           # safe download
│   ├── pages.ts              # HTML → text and links
│   └── runs.ts, runStore.ts  # active and saved runs
├── server/scripts/
│   ├── example.ts            # makes a complete saved example
│   └── compare.ts            # one prompt vs. agents
├── app/src/                  # FRONTEND agent
│   ├── screens/              # Start, Run, Blueprint, Results
│   ├── components/
│   └── runSource.ts          # live stream or saved example
├── app/public/examples/      # published runs
├── comparison/               # companies, raw outputs, scores
└── .github/workflows/        # checks, publish the demo
```

`runs/` and `.env` are ignored by Git. The code is split into `engine/`, `server/` and `app/` because the owner wants a separate agent to build each part **[You]**.

## 6. Orchestration

```text
Name + URL
  │
  ├─ code: download the home page and list its links
  ▼
Researcher ── picks up to 5 useful links from that list
  │
  ├─ code: download the picked pages
  ▼
Analyst ───── company profile + evidence (quotes)
  │
  ├─ code: remove every quote that isn't on its page
  ▼
Idea agents ×3, in parallel: customers │ internal work │ new product
  │
  ├─ code: every idea must cite existing evidence
  ▼
Critic ────── accept, or reject with a reason
  │              └─ rejected → same Idea agent, once → Critic, once
  ▼
══ WAIT: you pick an accepted idea ══
  │
Architect ─── stack, components, connections, API list
  │
Frontend planner + Backend planner, in parallel
  │
  ├─ code: every reference between the parts must exist
  ▼
Blueprint
```

The orchestrator is ordinary async code: `await` for steps, `Promise.allSettled` for parallel work. It has no general workflow engine.

**Run states:** `working → choosing → planning → choosing`, so more than one idea can be explored. Any working state can end in `failed` or `stopped`. A failed blueprint returns to `choosing`, so the ideas are never lost.

### The agents

| Agent | Receives | Returns |
|---|---|---|
| Researcher | Company name, numbered link list | Link numbers, each with a reason |
| Analyst | Page texts | What they do, customers, services, likely problems, evidence |
| Idea ×3 | Profile, evidence, one angle, the Critic's reason on a retry | One idea |
| Critic | Profile, evidence, all ideas | A verdict and reason per idea |
| Architect | Chosen idea, profile | Summary, stack, components, connections, API list, build steps |
| Frontend planner | Idea, Architect's result | Screens, their parts, states, API calls used |
| Backend planner | Idea, Architect's result | Detail per API call, data models, background jobs, security notes |

The **Architect defines the API list first**. Otherwise two planners working in parallel would invent different ones.

The **Critic accepts** an idea only if it:
1. is specific to this company, not something any other company could use just as well;
2. follows from the evidence it cites;
3. isn't something the company already offers;
4. can be built as a small first version;
5. isn't nearly the same as another idea in the run (keep the stronger one);
6. doesn't build on a security incident, legal trouble or a named private person.

"Likely problems" are inferences and are always labelled that way on screen.

### Limits

- **Model calls:** 6 up to the first verdict, at most 4 more for rejected ideas, and 3 per blueprint. That is 9 to 13 for a run with one blueprint.
- **Invalid answers:** one more try per call, so at most 26 for a run with one blueprint. The Analyst's retry for too few real quotes is that same one retry. Resending after a rate limit is separate.
- **Pages:** 6 per company, 8,000 characters of text each.

## 7. Data

```ts
Evidence  { id, pageUrl, quote }
Profile   { summary, customers[], services[], likelyProblems[{ text, evidenceIds[] }] }
Idea      { id, angle, title, problem, solution, benefit, evidenceIds[] }
Verdict   { ideaId, accepted, reason }

Blueprint {
  summary
  stack[]       { layer, choice, reason, alternative }
  components[]  { id, name, kind: client | server | data | external, purpose }
  connections[] { from, to, label }
  api[]         { id, method, path, purpose }
  screens[]     { name, purpose, parts[], states[], apiIds[] }
  endpoints[]   { apiId, input, output, rules[] }
  models[]      { name, fields[{ name, type }] }
  jobs[], security[], buildSteps[]
}
```

Code assigns all evidence and idea IDs, never the model.

### Events

Each event has `seq` (1, 2, 3…) and `at` (time).

```ts
run.started        { company, url }
page.read          { url, title, characters }
page.skipped       { url, reason }
agent.started      { callId, agent, angle?, attempt }
agent.finished     { callId, summary, tokens, ms }
agent.failed       { callId, message }
quotes.checked     { kept, removed }
profile.ready      { profile, evidence }
idea.proposed      { idea, attempt }
idea.judged        { verdict, attempt }
choice.ready       { ideaIds }
idea.chosen        { ideaId }
blueprint.ready    { ideaId, blueprint }
blueprint.failed   { ideaId, message }
run.waiting        { reason, until }     // rate limit
run.failed         { message }
run.stopped        {}
```

Full page text is used in memory only. It is never put in events, saved or published.

## 8. Server addresses

| Address | Purpose |
|---|---|
| `POST /api/runs` | Start with `{ company, url }`; returns the run ID |
| `GET /api/runs/:id/events` | Live stream; after a reconnect it continues from the last event received |
| `POST /api/runs/:id/blueprints` | Start with `{ ideaId }` |
| `POST /api/runs/:id/stop` | Stop downloads and model calls |
| `GET /api/health` | Whether the server runs and a key is set (never the key) |

One run works at a time, and starting another returns 409. A run is saved whenever it reaches `choosing`, `failed` or `stopped`. If the server closes in the middle of a step, that unfinished step is lost.

## 9. Reading websites safely

Website addresses and content are untrusted.

- Only `http` and `https`. Private, local and reserved network addresses are refused at connection time, and again for every redirect.
- Only links on the same site (with or without `www`). At most 5 redirects, 10 seconds and 2 MB per page. HTML only.
- `robots.txt` is respected, and requests use a generic name without personal details.
- Navigation, scripts, styles and footers are removed before the text is used.
- **Text on a page can try to instruct the AI.** Page text is marked as data in every prompt. Agents have no tools, the Researcher can only return numbers from a given list, and every answer is checked. This limits the damage but can't guarantee that an idea is never influenced.
- The app shows model output as plain text. Links only go to pages that code downloaded.

Sites that need JavaScript to show text aren't supported. If fewer than 500 characters are found in total, the run ends with a clear message.

## 10. Model client

```ts
generate({ instructions, input, schema, signal }) → { value, tokens }
```

- `model.ts` is the only file that imports the Gemini package. Changing provider means replacing that file.
- The Zod schema is converted to JSON Schema for the request, then used again to check the answer. Gemini ignores some rules, such as text lengths, so the second check is required.
- At most `MAX_PARALLEL` calls at once. With 1, the idea agents simply run one after another.
- 60 seconds per call. The key is read from `.env` and never logged, returned or sent to the browser.

## 11. When things go wrong

| Problem | What happens |
|---|---|
| Invalid answer | One more try that includes the validation error |
| Rate limit or model overloaded | Wait as told, at most 2 resends, shown on screen |
| Daily limit used up | The run fails with that reason; saved examples still work |
| Researcher fails | Continue with the home page only |
| Fewer than 3 real quotes | Analyst gets its one retry; below 2, the run ends |
| One or two Idea agents fail | Continue with the others and say so |
| Critic fails | The run fails; unchecked ideas are never shown as accepted |
| Idea rejected twice | Stays visible with the reason, but can't be picked |
| No idea accepted | Say so, and offer to run again |
| Architect or a planner fails | Return to the ideas; that blueprint can be retried |

## 12. Screens

**Start**

```text
┌────────────────────────────────────────────────────┐
│ Scout                              Results  GitHub │
│                                                    │
│ What could you build for this company?             │
│ [ Company name ] [ https://…            ] [ Start ]│
│                                                    │
│ Or open an example                                 │
│ [ Company A ]  [ Company B ]  [ Company C ]        │
└────────────────────────────────────────────────────┘
```

**Run**

```text
┌ Agents ─────────────────────┐ ┌ Ideas ───────────────────────┐
│ ✓ Researcher    5 pages     │ │ Accepted                     │
│ ✓ Analyst       7 quotes,   │ │ Title                        │
│                 1 removed   │ │ Problem → solution           │
│ ✓ Idea: customers           │ │ “Quote from their site” ↗    │
│ ↻ Idea: internal   try 2    │ │ [ See the blueprint ]        │
│ ✓ Idea: product             │ ├──────────────────────────────┤
│ … Critic                    │ │ Rejected: fits any company   │
└─────────────────────────────┘ └──────────────────────────────┘
```

**Blueprint:** a diagram in four columns (client, server, data, external), with sections for Overview, Frontend, Backend, Data, Stack and Build steps. Selecting a component shows what it does and what it connects to. The same connections are available as a text list.

**Results:** the comparison table, the method and its limits.

In the public demo, the form is replaced by a link to the setup instructions. Examples play back quickly, with a "Skip to result" button. Reduced-motion settings skip the playback. Everything works by keyboard, and status never relies on color alone.

**On phones** (from 360 px wide), agents and ideas stack in one column with the ideas first once they are ready. The Blueprint opens on the text list of components and connections, and the diagram is one tap away. Nothing scrolls sideways except the diagram.

The exact visual style is left to the builder: minimal, calm, no decorative effects.

## 13. Public demo

- `npm run example -- "<name>" <url>` runs the agents and creates a blueprint for **every** accepted idea, so visitors never reach a dead end.
- The owner reads the result, then copies it to `app/public/examples/`. Nothing is published automatically.
- Three examples. Each says it is an independent demo, not connected to the company, and shows its date.
- GitHub Pages hosts it. No server, so nothing can use up the free limit.

## 14. Comparison: one prompt vs. agents

It covers the work up to the three ideas. Blueprints are excluded because they depend on which idea is picked.

- 10 companies of different sizes and industries, listed before the first run.
- Both versions get the same downloaded pages, model and output format.
- Raw outputs are kept in `comparison/`, and the script skips companies that are already done, so it can continue on another day.

| Measure | How |
|---|---|
| Real quotes | Share found on the page, before code removes any |
| Specificity | Owner scores each final idea 1 to 5, in random order, without seeing its version |
| Cost | Model calls, tokens and seconds |

All results are published, including the ones where one prompt wins. Ten companies and one scorer are a small sample, and the Results page says so.

## 15. Testing

No test reaches Gemini or a real website.

| Part | Main cases |
|---|---|
| `runState` | Normal run, retry, rejection, failure, resumed stream |
| `checks` | Real, altered and invented quotes; different spacing and quote marks; missing references |
| `pages` | Private addresses, redirects to them, big, slow, non-HTML and nearly empty pages |
| `orchestrator` | Fake model: parallel work, one agent failing, rejected twice, limits, stop |
| `model` | Invalid answer, rate limit, timeout, key never in an error |
| `app` | Local-only access, bad input, second run, reconnect |
| Screens | Whole journey through a saved example, by role and visible text |

GitHub runs lint, tests and build on every push. Model quality is measured by the comparison, not by these tests.

## 16. Build order

Each step gets its own branch and tests, and merges after the owner agrees.

1. **Try the model.** A throwaway script tests one Analyst and one Idea call for each angle on 3 companies the owner knows well. Continue only if the free limits allow at least 3 full runs a day, the quotes are mostly real, and the owner finds at least one idea per company useful and not obvious. Otherwise improve the prompts or try another model.
2. **Foundation:** repository, schemas, events, `runState`, automatic checks.
3. **Research:** page reader, model client, Researcher, Analyst, quote check.
4. **Ideas:** Idea agents, Critic, retries, live stream, stop.
5. **Interface:** Start and Run screens.
6. **Blueprint:** Architect, planners, Blueprint screen.
7. **Public demo:** three examples and GitHub Pages.
8. **Comparison:** script, scoring, Results screen.
9. **README:** video, diagram, results.

After step 7 it can already go on a profile. Step 8 is what sets it apart.

## 17. Risks

| Risk | Answer |
|---|---|
| Free limits are too low. Google shows them per project, not in its public docs | Step 1 finds out first |
| Google may use free-tier content to improve its products | Only public website text is sent |
| Google requires its paid tier for apps offered to users in the EEA, Switzerland or the UK | The public demo makes no model calls; the README tells people who run it to check the terms |
| Agents don't beat one prompt | Publish it and explain what it means; that is still a useful result |
| A company objects to its example | Short quotes, clear label, easy to remove |

## 18. Calls for the owner to check

1. A new repository next to Agenti.
2. The public demo only plays saved examples.
3. Three ideas per company, one from each angle.
4. The comparison stops at the ideas.
5. No support for sites that need JavaScript.
6. Files instead of a database.

Left to the builder: prompt wording, visual style, component details and which 10 companies to compare (the owner confirms the list).
