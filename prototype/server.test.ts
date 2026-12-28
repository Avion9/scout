import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const PORT = 4298
const status = (path: string) => new Promise<number>((done, fail) => { request({ port: PORT, host: '127.0.0.1', path, headers: { host: `localhost:${PORT}` } }, (response) => { response.resume(); done(response.statusCode!) }).on('error', fail).end() })

test('starts empty and despite damaged saved runs, and survives an odd address', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'scout-server-'))
  writeFileSync(join(folder, 'cut-off.json'), '[{"seq":1'); writeFileSync(join(folder, 'empty.json'), '[]')
  const server = spawn(process.execPath, [new URL('./server.ts', import.meta.url).pathname], { env: { ...process.env, PORT: String(PORT), RUNS_DIR: folder }, stdio: 'ignore' })
  t.after(() => { server.kill(); rmSync(folder, { recursive: true, force: true }) })
  for (let i = 0; i < 50 && await status('/').catch(() => 0) !== 200; i++) await new Promise((done) => setTimeout(done, 100))
  assert.deepEqual(await (await fetch(`http://localhost:${PORT}/api/runs`)).json(), [])
  assert.equal(await status('//'), 400)
  assert.equal(await status('/'), 200)
})
