// PROTOTYPE: the agents and the order they work in.
import * as z from 'zod'
import type { Ask } from './models.ts'
import type { Load, Page } from './site.ts'

export type Emit = (event: { type: string; [key: string]: unknown }) => void
export interface Evidence { id: string; pageUrl: string; quote: string }
export interface Idea { id: string; angle: string; title: string; problem: string; solution: string; benefit: string; evidenceIds: string[] }
interface Tools { ask: Ask; load: Load; emit: Emit; signal: AbortSignal }

const Picks = z.object({ picks: z.array(z.object({ linkNumber: z.number().int(), reason: z.string() })) })
const Analysis = z.object({
  summary: z.string(), customers: z.array(z.string()), services: z.array(z.string()),
  quotes: z.array(z.object({ pageNumber: z.number().int(), quote: z.string() })),
  likelyProblems: z.array(z.object({ text: z.string(), quoteNumbers: z.array(z.number().int()) })),
})
const IdeaAnswer = z.object({ title: z.string(), problem: z.string(), solution: z.string(), benefit: z.string(), evidenceIds: z.array(z.string()) })
const Verdicts = z.object({ verdicts: z.array(z.object({ ideaId: z.string(), accepted: z.boolean(), reason: z.string() })) })
const Architecture = z.object({
  summary: z.string(),
  stack: z.array(z.object({ layer: z.string(), choice: z.string(), reason: z.string(), alternative: z.string() })),
  components: z.array(z.object({ id: z.string(), name: z.string(), kind: z.enum(['client', 'server', 'data', 'external']), purpose: z.string() })),
  connections: z.array(z.object({ from: z.string(), to: z.string(), label: z.string() })),
  api: z.array(z.object({ id: z.string(), method: z.string(), path: z.string(), purpose: z.string() })),
  buildSteps: z.array(z.string()),
})
const Frontend = z.object({ screens: z.array(z.object({ name: z.string(), purpose: z.string(), parts: z.array(z.string()), states: z.array(z.string()), apiIds: z.array(z.string()) })) })
const Backend = z.object({
  endpoints: z.array(z.object({ apiId: z.string(), input: z.string(), output: z.string(), rules: z.array(z.string()) })),
  models: z.array(z.object({ name: z.string(), fields: z.array(z.object({ name: z.string(), type: z.string() })) })),
  jobs: z.array(z.string()), security: z.array(z.string()),
})

const RESEARCHER = `You choose which pages of a company's website to read, to learn what it does, for whom, and where its work or its customers' experience could be easier.
Pick 5 links by number. Prefer pages about services, how things work, help, prices, terms or customers. Avoid news, jobs, legal notices, login pages and near-duplicates.`
const ANALYST = `You study a company through its own website, so that a software engineer can suggest a project to it.
Write in plain English. Describe in two sentences what the company does and for whom.
Collect about 8 quotes that reveal how it works, what it promises, or where effort, cost or friction is likely. Copy each one word for word, in its original language, 20 to 200 characters, from a single sentence. Avoid slogans. pageNumber is the number of the page it is on. Use at least 3 different pages when you can.
Leave out security incidents, legal trouble and named private people.
Then name 4 to 6 likely problems. These are guesses: tie each to the quotes that suggest it, using their position in your quotes list, starting at 1.`
const ideaRules = (focus: string) => `You suggest one software project to a company. Your focus: ${focus}
The idea must:
1. be specific to this company, not something any other company could use just as well;
2. follow from the evidence you cite, by its ID;
3. not be something the company already offers;
4. be possible as a small first version by one engineer in a few weeks.
Don't suggest a general chatbot, dashboard or website redesign. Name the exact moment that gets better, and for whom. Say "probably" when you guess how the company works internally. Don't invent numbers or facts.
Use plain English. The title has at most 6 words. Problem, solution and benefit have at most 2 short sentences each, and never mention evidence IDs.`
const CRITIC = `You decide which project ideas are good enough to show. Accept an idea only if it:
1. is specific to this company. Reject a generic idea that any other company could use just as well;
2. follows from the evidence it cites;
3. isn't something the company already offers;
4. can be built as a small first version;
5. isn't nearly the same as another idea, including the ones already accepted (keep the stronger one);
6. doesn't build on a security incident, legal trouble or a named private person.
Reject when unsure. Give exactly one verdict per idea. The reason is one plain sentence of at most 25 words about this idea, without IDs or rule numbers.`
const ARCHITECT = `You design a small first version of a software project that one engineer can build in a few weeks.
Choose the tech stack that fits this project, not a default one: 4 to 6 layers. Each reason is one full sentence about why it suits this project in particular, and each alternative is one real technology for the same job.
List 5 to 8 components: client (what people use), server, data (storage) and external (other systems). Use short lowercase IDs. Connect them with labels of at most 5 words that say what is sent.
Define the 3 to 6 API calls that the frontend and backend share. Then give 5 to 7 build steps, in order.
The summary has 2 or 3 sentences: what the first version does and for whom, then what must be confirmed with the company.
Treat the company's internal systems as unknown and show them as external. Use plain English and short sentences.`
const FRONTEND = `You plan the screens for this project. Use only the API calls you are given, by ID.
Describe 2 to 4 screens. For each: its purpose in one sentence, its main parts, and the states it needs, such as loading, empty and error, each with what the person sees. Short phrases in plain English.`
const BACKEND = `You plan the backend for this project. Give details for every API call you are given, by ID: input, output, and the rules it enforces.
Then list the data models with their fields and types, any background jobs, and the 3 to 5 security points that matter most here. Short phrases in plain English.`

export const FOCUS = {
  customers: { name: 'Idea: customers', text: 'make something easier for the people who buy from or use this company.' },
  internal: { name: 'Idea: daily work', text: 'save time or prevent mistakes in the daily work of its employees. Don\'t suggest something for customers.' },
  product: { name: 'Idea: new offer', text: 'a small new product or service it could charge for separately. It must not simply fix a step in the current process.' },
} as const

const clean = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[“”„«»]/g, '"').replace(/[‘’‚]/g, "'")
  .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim()

/** The AI never vouches for its own quotes: each one must be on the page it names. */
export function realQuotes(quotes: { pageNumber: number; quote: string }[], pages: Page[]) {
  const evidence: Evidence[] = []
  const ids = new Map<number, string>()
  quotes.forEach(({ pageNumber, quote }, i) => {
    const page = pages[pageNumber - 1]
    if (!page || clean(quote).length < 20 || !clean(page.text).includes(clean(quote))) return
    ids.set(i + 1, `e${evidence.length + 1}`)
    evidence.push({ id: `e${evidence.length + 1}`, pageUrl: page.url, quote })
  })
  return { evidence, ids, removed: quotes.length - evidence.length }
}

let calls = 0
async function work<T>({ ask, emit, signal }: Tools, name: string, request: Omit<Parameters<typeof ask<T>>[0], 'signal' | 'onSwitch'>, describe: (value: T) => string, extra = {}): Promise<T> {
  const callId = `c${++calls}`
  emit({ type: 'agent.started', callId, name, ...extra })
  try {
    const { value, tokens, model } = await ask({ ...request, signal, onSwitch: (reason) => emit({ type: 'agent.switched', callId, reason }) })
    emit({ type: 'agent.finished', callId, summary: describe(value), tokens, model })
    return value
  } catch (error) {
    if (!signal.aborted) emit({ type: 'agent.failed', callId, message: (error as Error).message })
    throw error
  }
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

async function research(tools: Tools, company: string, url: string) {
  const { load, emit, signal } = tools
  const { page: home, links } = await load(url, signal)
  const pages = [home]
  const read = (page: Page) => emit({ type: 'page.read', url: page.url, title: page.title, characters: page.text.length })
  read(home)

  if (links.length) {
    let chosen = links.slice(0, 5)
    try {
      const { picks } = await work(tools, 'Researcher', { instructions: RESEARCHER, data: { company, links }, schema: Picks }, ({ picks }) => `Chose ${count(Math.min(picks.length, 5), 'page')}`)
      const wanted = new Set(picks.map((pick) => pick.linkNumber))
      chosen = links.filter((link) => wanted.has(link.number)).slice(0, 5)
    } catch { signal.throwIfAborted() }
    const results = await Promise.allSettled(chosen.map((link) => load(link.url, signal)))
    results.forEach((result, i) => {
      if (result.status === 'fulfilled' && result.value.page.text.length > 200) { pages.push(result.value.page); read(result.value.page) }
      else emit({ type: 'page.skipped', url: chosen[i].url, reason: result.status === 'rejected' ? (result.reason as Error).message : 'Almost no text.' })
    })
  }
  if (pages.reduce((sum, page) => sum + page.text.length, 0) < 500) throw new Error("This site has too little readable text. It may need JavaScript, which Scout doesn't support.")

  const analysis = await work(tools, 'Analyst', {
    instructions: ANALYST, schema: Analysis, data: { company, pages: pages.map((page, i) => ({ pageNumber: i + 1, ...page })) },
    check: (value) => realQuotes(value.quotes, pages).evidence.length < 3 ? 'Too few quotes are really on the pages. Copy them exactly.' : null,
  }, (value) => { const { evidence, removed } = realQuotes(value.quotes, pages); return `${count(evidence.length, 'real quote')}${removed ? `, ${removed} removed` : ''}` })
  const { evidence, ids, removed } = realQuotes(analysis.quotes, pages)
  const profile = {
    summary: analysis.summary, customers: analysis.customers, services: analysis.services,
    likelyProblems: analysis.likelyProblems.map(({ text, quoteNumbers }) => ({ text, evidenceIds: quoteNumbers.flatMap((n) => ids.get(n) ?? []) })).filter((problem) => problem.evidenceIds.length),
  }
  emit({ type: 'quotes.checked', kept: evidence.length, removed })
  emit({ type: 'profile.ready', profile, evidence })

  const suggest = async (angle: keyof typeof FOCUS, attempt: number, rejected?: { idea: Idea; reason: string }): Promise<Idea> => {
    const answer = await work(tools, FOCUS[angle].name, {
      instructions: ideaRules(FOCUS[angle].text) + (rejected ? '\nYour last idea was rejected. Suggest a clearly different one that avoids the reason given.' : ''),
      data: { company, profile, evidence, rejected }, schema: IdeaAnswer,
      check: (value) => !value.evidenceIds.length || value.evidenceIds.some((id) => !evidence.some((item) => item.id === id)) ? 'Cite at least one evidence ID from the list, and no others.' : null,
    }, (value) => value.title, { attempt })
    const idea = { id: `${angle}-${attempt}`, angle, ...answer }
    emit({ type: 'idea.proposed', idea, attempt })
    return idea
  }
  const judge = async (ideas: Idea[], attempt: number, accepted: Idea[] = []) => {
    const { verdicts } = await work(tools, 'Critic', {
      instructions: CRITIC, data: { company, profile, evidence, ideas, alreadyAccepted: accepted }, schema: Verdicts,
      check: (value) => ideas.every((idea) => value.verdicts.filter((verdict) => verdict.ideaId === idea.id).length === 1) ? null : 'Give exactly one verdict for each idea ID.',
    }, (value) => { const yes = value.verdicts.filter((verdict) => verdict.accepted).length; return `Accepted ${yes} of ${ideas.length}` }, { attempt })
    return ideas.map((idea) => {
      const verdict = verdicts.find((item) => item.ideaId === idea.id)!
      emit({ type: 'idea.judged', verdict, attempt })
      return { idea, ...verdict }
    })
  }
  const finished = <T>(results: PromiseSettledResult<T>[]) => { signal.throwIfAborted(); return results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []) }

  const first = finished(await Promise.allSettled((Object.keys(FOCUS) as (keyof typeof FOCUS)[]).map((angle) => suggest(angle, 1))))
  if (!first.length) throw new Error('None of the idea agents gave a usable answer.')
  const judged = await judge(first, 1)
  const accepted = judged.filter((item) => item.accepted).map((item) => item.idea)
  const rejected = judged.filter((item) => !item.accepted)
  if (rejected.length) {
    const second = finished(await Promise.allSettled(rejected.map(({ idea, reason }) => suggest(idea.angle as keyof typeof FOCUS, 2, { idea, reason }))))
    if (second.length) accepted.push(...(await judge(second, 2, accepted)).filter((item) => item.accepted).map((item) => item.idea))
  }
  emit({ type: 'choice.ready', ideaIds: accepted.map((idea) => idea.id) })
}

async function plan(tools: Tools, company: string, summary: string, idea: Idea) {
  const extra = { ideaId: idea.id }
  tools.emit({ type: 'idea.chosen', ideaId: idea.id })
  const architecture = await work(tools, 'Architect', {
    instructions: ARCHITECT, data: { company, about: summary, idea }, schema: Architecture,
    check: ({ components, connections, api }) => {
      const known = new Set(components.map((component) => component.id))
      const lost = connections.find((connection) => !known.has(connection.from) || !known.has(connection.to))
      return lost ? `The connection ${lost.from} to ${lost.to} uses an unknown component ID.` : components.length < 3 || !api.length ? 'Add the missing components and API calls.' : null
    },
  }, (value) => `${value.components.length} components, ${count(value.api.length, 'API call')}`, extra)
  const shared = { idea, summary: architecture.summary, stack: architecture.stack, components: architecture.components, api: architecture.api }
  const known = (ids: string[]) => ids.every((id) => architecture.api.some((call) => call.id === id))
  const [frontend, backend] = await Promise.all([
    work(tools, 'Frontend planner', { instructions: FRONTEND, data: shared, schema: Frontend, check: (value) => value.screens.every((screen) => known(screen.apiIds)) ? null : 'Use only the given API IDs.' }, (value) => count(value.screens.length, 'screen'), extra),
    work(tools, 'Backend planner', { instructions: BACKEND, data: shared, schema: Backend, check: (value) => known(value.endpoints.map((endpoint) => endpoint.apiId)) ? null : 'Use only the given API IDs.' }, (value) => count(value.models.length, 'data model'), extra),
  ])
  tools.emit({ type: 'blueprint.ready', ideaId: idea.id, blueprint: { ...architecture, ...frontend, ...backend } })
}

export async function runResearch(tools: Tools, company: string, url: string) {
  tools.emit({ type: 'run.started', company, url })
  try { await research(tools, company, url) } catch (error) {
    if (tools.signal.aborted) tools.emit({ type: 'run.stopped' })
    else tools.emit({ type: 'run.failed', message: /fetch failed|timeout/i.test((error as Error).message) ? "Scout couldn't reach this website. Check the address." : (error as Error).message })
  }
}
export async function runBlueprint(tools: Tools, company: string, summary: string, idea: Idea) {
  try { await plan(tools, company, summary, idea) } catch (error) {
    tools.emit({ type: 'blueprint.failed', ideaId: idea.id, message: tools.signal.aborted ? 'You stopped this blueprint.' : (error as Error).message })
  }
}
