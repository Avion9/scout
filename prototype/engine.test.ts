import assert from 'node:assert/strict'
import { test } from 'node:test'
import { realQuotes, runResearch } from './engine.ts'
import type { Ask } from './models.ts'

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
      : (ideaCalls++, { title: 't', problem: 'p', solution: 's', benefit: 'b', evidenceIds: ['e1'] })
    return { value, tokens: 1, model: 'fake' }
  }) as unknown as Ask
  await runResearch({ ask, load: async () => ({ page, links: [] }), emit: (event) => events.push(event), signal: new AbortController().signal }, 'A', page.url)
  assert.equal(ideaCalls, 4)
  assert.deepEqual(events.at(-1), { type: 'choice.ready', ideaIds: ['internal-1', 'product-1', 'customers-2'] })
})
