# Scout

**[Try the online demo](https://avion9.github.io/scout/)** with two recorded searches. It needs no key and no installation.

Scout takes a company's name and website, works out what the company does, and suggests software projects that could help it. Pick an idea, and Scout plans how to build it, from the screens to the database.

Behind it is a team of nine AI agents. The code that coordinates them is written from scratch in TypeScript, without an agent framework.

![An idea for adesso: "Check security rules for your industry", with what happens today beside what gets better](docs/images/idea.png)

## How it works

**1. Enter a company.** Its name fills the orbit as you type.

![The start screen asks "Who are we building for?"](docs/images/start.png)

**2. Watch the agents work.** Each row is one agent, so you can see which ones work at the same time.

![A timeline of six agents, three of them working at the same time](docs/images/agents.png)

**3. Choose an idea and see the plan.** The simple view explains it in everyday words. The technical view shows the architecture, API, data, tech stack and build steps.

![The technical plan, with a diagram of the parts and how they connect](docs/images/plan.png)

## The agents

```mermaid
flowchart LR
  R[Researcher] --> A[Analyst]
  A --> Q{{Code checks<br>every quote}}
  Q --> I
  subgraph I[Work at the same time]
    C[Ideas for customers]
    D[Ideas for daily work]
    N[Ideas for a new offer]
  end
  I --> K[Critic]
  K -. rejected: one more try .-> I
  K --> P((You pick<br>an idea))
  P --> T[Architect]
  T --> F[Frontend planner]
  T --> B[Backend planner]
```

| Agent | Job |
|---|---|
| Researcher | Chooses which pages of the website are worth reading |
| Analyst | Describes the company and collects quotes, with translations |
| Three idea agents | Work at the same time, each from a different angle |
| Critic | Rejects ideas that are generic, unsupported or already offered |
| Architect | Chooses the tech stack, the parts and the API |
| Frontend and backend planners | Work at the same time from the same API |

The code decides the order of the steps, and the agents decide what goes into them. That makes a run predictable, easy to follow and possible to stop.

## Design decisions

- **The AI can't vouch for its own quotes.** Code looks up every quote on the page it came from and removes the ones it can't find. In the app, "Why this idea?" shows each quote with the text around it and a link to the source.
- **Rejected ideas get a second chance.** The Critic's reason goes back to the idea agent, which has to suggest something clearly different.
- **Answers are checked before use.** Each one must match a schema and pass its own rules. For example, a diagram can't connect parts that don't exist. If an answer fails, the agent is told what was wrong and tries again.
- **One model can fail without stopping the run.** If Gemini is busy, slow or at its limit, Qwen takes over, and the screen says so.
- **A run is a list of events.** The live screen, the replay and the saved runs all come from the same list.
- **Websites can't reach into your network.** Every address, also after a redirect, is checked while connecting. Private addresses are refused, and each page has a size and time limit.
- **Website text is treated as data.** Agents are told not to follow instructions in it, and the page never shows it as HTML.

## Run it

You need [Node.js 24](https://nodejs.org) or newer and a free API key from [Google AI Studio](https://aistudio.google.com/apikey), [Groq](https://console.groq.com/keys) or both. You can also [use your own model](#use-your-own-model) instead.

```bash
npm install
cp .env.example .env   # then add your keys
npm run prototype      # opens on http://localhost:4200
```

Run the tests with `npm test`. They cover the agents' workflow with stand-in answers, and the page in a real browser.

## Use your own model

If you have a key for a stronger model, fill in these three lines in `.env` and start Scout again:

```bash
AI_KEY=your-key
AI_MODEL=name-of-the-model
AI_URL=https://api.openai.com/v1
```

It works with services that accept OpenAI's request format. For Claude, the address is `https://api.anthropic.com/v1`, and for OpenRouter `https://openrouter.ai/api/v1`.

- **Order:** your model works first. If it fails, Gemini and then Qwen take over when you have their keys, and the screen says why.
- **Cost:** your AI company charges you. A search takes 6 to 10 requests and a build plan takes 3, or more when an answer has to be corrected.
- **Your key** stays on your computer and is only sent to the address in `AI_URL`.
- **Not tested with a real paid model yet,** only with a stand-in service. Anthropic describes this way of reaching Claude as meant mainly for testing and comparing models.

## Limits

Scout is a working prototype for your own computer. The online demo only replays recorded searches, because the app itself isn't ready for many users at once.

- **Websites:** in a test with 40 addresses, Scout could read 29. The others refuse automated readers, need JavaScript or didn't answer. You can paste text from those websites instead.
- **Free AI plans:** Gemini's daily limit is enough for about two searches. After that Qwen takes over, which is slower and gives weaker ideas.
- **Ideas are suggestions.** The quotes are real, but the problems are the AI's guesses.
- **Not included yet:** `robots.txt` support and a comparison with a single prompt.

## Built with

TypeScript on Node.js, Gemini 3.6 Flash, Qwen 3.8 on Groq, Zod and htmlparser2. The interface is plain HTML, CSS and JavaScript.

| Where | What |
|---|---|
| [`prototype/engine.ts`](prototype/engine.ts) | The agents and the order they work in |
| [`prototype/models.ts`](prototype/models.ts) | Asks the models, checks answers and switches to the backup |
| [`prototype/site.ts`](prototype/site.ts) | Reads the website safely |
| [`prototype/index.html`](prototype/index.html) | The interface |
| [`docs/`](docs) | The design, the plan and the comparison of free models |

The companies shown are examples. Scout isn't connected to them.

## License

[MIT](LICENSE)
