import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readRun } from './run.js'

for (const id of ['adesso', 'rauch']) test(`every idea in the demo for ${id} has a full plan and real quotes`, () => {
  const text = readFileSync(new URL(`./demo/${id}.json`, import.meta.url), 'utf8'), run = readRun(JSON.parse(text))
  assert.equal(run.status, 'choosing'); assert.equal(run.accepted.length, 3)
  for (const idea of run.accepted) {
    const plan = run.blueprints[idea.id]
    assert.ok(plan?.plain?.steps.length, idea.title)
    assert.ok(plan.components.length >= 3 && plan.screens.length && plan.endpoints.length, idea.title)
    assert.ok(plan.models.length && plan.models.every((m: { fields: unknown[] }) => m.fields.length), `${idea.title}: the Data tab`)
    for (const quote of idea.evidenceIds) assert.ok(run.evidence.some((e: { id: string }) => e.id === quote), quote)
  }
  assert.doesNotMatch(text, /\/Users\/|@gmail|blueprint\.failed/)
})
