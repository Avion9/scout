import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as z from 'zod'
import { locate, realQuotes, runBlueprint, runResearch } from './engine.ts'
import { createAsk, limitMessage, type Ask } from './models.ts'
import { headline, planCalls, readRun, said } from './run.js'

const page = { url: 'https://a.example/', title: 'A', text: 'Members get 24/7-access to every club in town. '.repeat(20) }

test('keeps real quotes, also with special hyphens, and removes invented ones', () => {
  const { evidence, removed } = realQuotes([{ pageNumber: 1, quote: 'Members get 24/7‑access to every club' }, { pageNumber: 1, quote: 'Members get a free towel every single day' }], [page])
  assert.deepEqual([evidence.length, evidence[0].id, removed], [1, 'e1', 1])
})

test('a rejected idea gets one more try, and only accepted ideas can be chosen', async () => {
  const events: { type: string; [key: string]: unknown }[] = []
  let ideaCalls = 0
  const ask = (async ({ instructions, data }: { instructions: string; data: { ideas: { id: string }[] } }) => {
    const value = instructions.startsWith('You study') ? { summary: 's', customers: [], services: [], quotes: [1, 2, 3].map(() => ({ pageNumber: 1, quote: 'Members get 24/7-access to every club' })), likelyProblems: [] }
      : instructions.startsWith('You decide') ? { verdicts: data.ideas.map(({ id }) => ({ ideaId: id, accepted: id !== 'customers-1', reason: 'r' })) }
      : (ideaCalls++, { name: 'n', title: 't', today: 'p', withIdea: 's', how: 'h', evidenceIds: ['e1'] })
    return { value, tokens: 1, model: 'fake' }
  }) as unknown as Ask
  await runResearch({ ask, load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: new AbortController().signal }, 'A', page.url)
  assert.equal(ideaCalls, 4)
  assert.deepEqual(events.at(-1), { type: 'choice.ready', ideaIds: ['internal-1', 'product-1', 'customers-2'] })
})

test('takes the quote and the text around it from the page itself', () => {
  const text = 'Another line.\nYou can  pause for “4 weeks” a year. More weeks cost 2,99 €.\nLast line.'
  assert.deepEqual(locate(text, 'pause for "4 weeks" a year.'), { quote: 'pause for “4 weeks” a year.', before: 'You can  ', after: ' More weeks cost 2,99 €.' })
  assert.equal(locate(text, 'pause for 5 weeks a year.'), null)
  assert.equal(locate(text, 'use for "4 weeks" a year. Mo')!.quote, 'pause for “4 weeks” a year. More')
  const long = locate(`${'Early words here. '.repeat(30)}The quote stands right here. ${'Later words here. '.repeat(30)}`, 'The quote stands right here.')!
  assert.ok(long.before.length <= 200 && long.before.startsWith('Early') && long.before.endsWith('here. '))
  assert.ok(long.after.length <= 200 && long.after.endsWith('here.'))
})

test('a translation is kept only when it differs from the quote', () => {
  const quote = 'Members get 24/7-access to every club'
  assert.deepEqual(realQuotes([{ pageNumber: 1, quote, english: quote }, { pageNumber: 1, quote, english: 'Other words' }], [page]).evidence.map((e) => e.english), ['', 'Other words'])
})

test('the screens know what each agent did, also after a second try', () => {
  const call = (callId: string, name: string, at: number, attempt = 1, extra = {}) => [{ type: 'agent.started', callId, name, attempt, at, ...extra }, { type: 'agent.finished', callId, summary: `${name} done`, at: at + 10 }]
  const run = readRun([{ type: 'run.started', company: 'A', at: 100 }, ...call('c1', 'Critic', 110), ...call('c2', 'Critic', 130, 2), { type: 'choice.ready', ideaIds: [], at: 150 }, ...call('c3', 'Architect', 200, 1, { ideaId: 'x' }), ...call('c4', 'Architect', 300, 1, { ideaId: 'x' })])
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 5), 'Waiting')
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 15), 'Working')
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 35), 'Second try')
  assert.equal(said(run.calls.slice(0, 2), 'Waiting', 50), 'Second try: Critic done')
  assert.equal(headline(run, 35), 'The Critic is checking the second tries')
  assert.deepEqual(planCalls(run.calls, 'x').map((c) => c.callId), ['c4'])
  assert.deepEqual([run.status, run.length, run.accepted.length], ['choosing', 50, 0])
})

test('a used-up free limit is explained, with the time to wait', async (t) => {
  assert.equal(limitMessage(39_240), 'The free AI limit is used up. Try again in about 11 hours.')
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 429, headers: { 'retry-after': '1200' } }))
  await assert.rejects(createAsk(undefined, 'key')({ instructions: '', data: {}, schema: z.object({}), signal: new AbortController().signal }), /limit is used up\. Try again in about 20 minutes/)
})

test('says whether the key or the connection to the AI is the problem', async (t) => {
  const request = { instructions: '', data: {}, schema: z.object({}), signal: new AbortController().signal }
  const answer = t.mock.method(globalThis, 'fetch', async () => new Response('{"error":{"code":400,"message":"API key not valid. Please pass a valid API key."}}', { status: 400, headers: { 'content-type': 'application/json' } }))
  await assert.rejects(createAsk('bad')(request), /Check GEMINI_API_KEY/)
  answer.mock.mockImplementation(async () => new Response('{}', { status: 401 }))
  await assert.rejects(createAsk(undefined, 'bad')(request), /Check GROQ_API_KEY/)
  answer.mock.mockImplementation(async () => { throw new TypeError('fetch failed') })
  await assert.rejects(createAsk(undefined, 'key')(request), /couldn't reach the AI/)
  await assert.rejects(createAsk('key')(request), /couldn't reach the AI/)
  const events: { type: string; [key: string]: unknown }[] = []
  await runResearch({ ask: createAsk(undefined, 'key'), load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: request.signal }, 'A', page.url)
  assert.match(String(events.at(-1)!.message), /couldn't reach the AI/)
})

test('reads the first links when the Researcher chooses none that exist', async () => {
  const read: string[] = []
  const ask = (async ({ instructions }: { instructions: string }) => { if (instructions.startsWith('You choose')) return { value: { picks: [{ linkNumber: 99, reason: 'r' }] }, tokens: 1, model: 'fake' }; throw new Error('enough') }) as unknown as Ask
  await runResearch({ ask, load: async (url) => { read.push(url); return { page: { ...page, url }, links: [{ number: 1, url: 'https://a.example/help', text: 'Help' }] } }, emit: () => {}, signal: new AbortController().signal }, 'A', page.url)
  assert.deepEqual(read, [page.url, 'https://a.example/help'])
})

test('when one planner fails, the other stops before the plan is reported as failed', async () => {
  const events: { type: string; [key: string]: unknown }[] = []
  let stopped = false
  const ask = (async ({ instructions, signal }: { instructions: string; signal: AbortSignal }) => {
    if (instructions.startsWith('You design')) return { value: { components: [], api: [] }, tokens: 1, model: 'fake' }
    if (instructions.startsWith('You plan the screens')) throw new Error('broken')
    await new Promise((done, fail) => { setTimeout(done, 300); signal.addEventListener('abort', () => { stopped = true; fail(new Error('stopped')) }) })
    return { value: { models: [] }, tokens: 1, model: 'fake' }
  }) as unknown as Ask
  await runBlueprint({ ask, load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: new AbortController().signal }, 'A', 's', { id: 'x' } as Parameters<typeof runBlueprint>[3])
  assert.deepEqual([stopped, events.at(-1)], [true, { type: 'blueprint.failed', ideaId: 'x', message: 'broken' }])
  const length = events.length
  await new Promise((done) => setTimeout(done, 400))
  assert.equal(events.length, length)
})
