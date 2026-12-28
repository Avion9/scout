import assert from 'node:assert/strict'
import dns from 'node:dns'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { gzipSync } from 'node:zlib'
import { isPublic, load, readAddress } from './site.ts'

const signal = new AbortController().signal, html = { 'content-type': 'text/html' }
/** A website on this computer. Every name leads to it, except private.example, which leads to a home network. */
async function website(t: TestContext, answer: RequestListener) {
  const server = createServer(answer).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  t.after(() => { server.closeAllConnections(); server.close() })
  t.mock.method(dns, 'lookup', (host: string, _: object, done: (error: null, found: dns.LookupAddress[]) => void) => done(null, [{ address: host.startsWith('private') ? '192.168.1.1' : '127.0.0.1', family: 4 }]))
  const { port } = server.address() as AddressInfo
  return { port, read: (path = '/', host = 'site.example') => load(`http://${host}:${port}${path}`, signal, (ip) => ip === '127.0.0.1') }
}

test('only public addresses count as public', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '2002:7f00:1::', '64:ff9b::7f00:1']) assert.equal(isPublic(ip), false, ip)
  for (const ip of ['93.184.216.34', '172.32.0.1', '2606:4700::1111']) assert.equal(isPublic(ip), true, ip)
  for (const address of ['localhost', 'localhost.:4200', '127.0.0.1', '0x7f.1', '[::1]', 'printer.local']) assert.throws(() => readAddress(address), address)
})

test('a name or redirect that leads to a private address is refused', async (t) => {
  let port = 0
  const site = await website(t, (request, response) => {
    if (request.url === '/moved') return response.writeHead(302, { location: '/' }).end()
    if (request.url === '/loop') return response.writeHead(302, { location: '/loop' }).end()
    if (request.url === '/to-name') return response.writeHead(302, { location: `http://private.example:${port}/` }).end()
    if (request.url === '/to-number') return response.writeHead(302, { location: `http://127.0.0.1:${port}/` }).end()
    response.writeHead(200, html).end('<p>Fine</p>')
  })
  port = site.port
  assert.equal((await site.read('/moved')).page.text, 'Fine')
  await assert.rejects(site.read('/', 'private.example'), /private network/)
  await assert.rejects(site.read('/to-name'), /private network/)
  await assert.rejects(site.read('/to-number'), /private network/)
  await assert.rejects(site.read('/loop'), /redirects too often/)
})

test('reads text and links, also from older and compressed pages', async (t) => {
  const page = '<title>Shop &amp; more</title><nav><a href="/prices">Our <b>prices</b></a><a href="https://other.example/">x</a><a href="/a.pdf">y</a></nav><script>no()</script><style>no{}</style><h1>Hello</h1>Prüfung für<br>Geschäfte <b>heu</b>te<footer>no</footer>'
  const site = await website(t, (request, response) => {
    if (request.url === '/old') return response.writeHead(200, { 'content-type': 'text/html; charset=iso-8859-1' }).end(Buffer.from(page, 'latin1'))
    if (request.url === '/old-meta') return response.writeHead(200, html).end(Buffer.from(`<meta charset="windows-1252">${page}`, 'latin1'))
    if (request.url === '/zipped') return response.writeHead(200, { ...html, 'content-encoding': 'gzip' }).end(gzipSync(page))
    response.writeHead(200, html).end(page)
  })
  for (const path of ['/', '/old', '/old-meta', '/zipped']) {
    const { page, links } = await site.read(path)
    assert.deepEqual([page.title, page.text], ['Shop & more', 'Hello\nPrüfung für\nGeschäfte heute'], path)
    assert.deepEqual(links, [{ number: 1, url: `http://site.example:${site.port}/prices`, text: 'Our prices' }], path)
  }
})

test('huge, deeply nested and other files cannot hold up Scout', async (t) => {
  let sent = 0
  const site = await website(t, async (request, response) => {
    if (request.url === '/file') return response.writeHead(200, { 'content-type': 'application/zip' }).end('x')
    if (request.url === '/deep') return response.writeHead(200, html).end('<p>Start</p>' + '<div>'.repeat(390_000))
    response.writeHead(200, html).write('<p>Start</p>')
    while (!response.destroyed && sent < 200) { sent++; if (!response.write(' '.repeat(1_000_000))) await new Promise((done) => { response.once('drain', done); response.once('close', done) }) }
    response.end()
  })
  await assert.rejects(site.read('/file'), /isn't a web page/)
  assert.equal((await site.read('/huge')).page.text, 'Start')
  assert.ok(sent < 50, `sent ${sent} MB`)
  const began = Date.now()
  assert.equal((await site.read('/deep')).page.text, 'Start')
  assert.ok(Date.now() - began < 5000, `took ${Date.now() - began} ms`)
})

test('says when a website cannot be reached or refuses', async (t) => {
  const site = await website(t, (_, response) => response.writeHead(403).end())
  await assert.rejects(site.read(), /refuses automated readers/)
  await assert.rejects(load('http://site.example:1/', signal, () => true), /couldn't reach this website/)
})
