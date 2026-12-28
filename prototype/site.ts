// PROTOTYPE: reads a company site. Addresses and pages are untrusted.
// shortcut: ignores robots.txt; add it before Scout runs anywhere but on its user's own computer.
import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'
import { Parser } from 'htmlparser2'

export interface Page { url: string; title: string; text: string }
export interface Link { number: number; url: string; text: string }
export type Load = (url: string, signal: AbortSignal) => Promise<{ page: Page; links: Link[] }>

const MOST_BYTES = 2_000_000
/** Problems that can be shown to the person as they are. */
class SiteError extends Error {}

export function readAddress(input: string): string {
  const url = new URL(/^[a-z]+:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`)
  const host = url.hostname.replace(/\.$/, '')
  if (!/^https?:$/.test(url.protocol) || url.username || !host.includes('.') || isIP(host) || host.startsWith('[') || /\.(local|internal|localhost)$/.test(host)) throw new Error('not public')
  return url.href
}

const reserved = new BlockList()
for (const range of ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/3']) { const [net, bits] = range.split('/'); reserved.addSubnet(net, Number(bits)) }
for (const range of ['2001::/23', '2001:db8::/32', '2002::/16']) { const [net, bits] = range.split('/'); reserved.addSubnet(net, Number(bits), 'ipv6') }
/** Public IPv6 addresses all start with 2 or 3. */
export const isPublic = (ip: string) => isIP(ip) === 4 ? !reserved.check(ip) : /^[23][\da-f]{3}:/i.test(ip) && !reserved.check(ip, 'ipv6')

/** Opens one address. The IP is checked while connecting, so a name can't lead to a private address. */
function open(address: string, signal: AbortSignal, allowed: (ip: string) => boolean): Promise<http.IncomingMessage> {
  const lookup: LookupFunction = (host, options, done) => dns.lookup(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, '')
    if (!found.length || found.some(({ address }) => !allowed(address))) return done(new SiteError('This address leads to a private network, so Scout doesn\'t open it.'), '')
    if (options.all) done(null, found); else done(null, found[0].address, found[0].family)
  })
  return new Promise((resolve, reject) => {
    const headers = { 'user-agent': 'Scout/1.0', accept: '*/*', 'accept-language': '*', 'accept-encoding': 'gzip, deflate, br' }
    // Some sites send more headers than Node accepts by default.
    ;(address.startsWith('https:') ? https : http).get(address, { headers, lookup, signal, maxHeaderSize: 65_536 }, resolve).on('error', reject)
  })
}

async function download(start: string, signal: AbortSignal, allowed: (ip: string) => boolean) {
  let address = start
  for (let hop = 0; hop <= 10; hop++) {
    const response = await open(address, signal, allowed).catch((error) => {
      // Some sites only exist with www in front.
      if (error.code !== 'ENOTFOUND' || hop || /\/\/www\./.test(address)) throw error
      address = address.replace('//', '//www.')
      return open(address, signal, allowed)
    })
    const status = response.statusCode!, { location } = response.headers
    if (status >= 300 && status < 400 && location) {
      response.destroy()
      try { address = readAddress(new URL(location, address).href) } catch { throw new SiteError('This address leads to a private network, so Scout doesn\'t open it.') }
      continue
    }
    const type = response.headers['content-type'] ?? ''
    if (status >= 400 || (type && !/html/i.test(type))) {
      response.destroy()
      throw new SiteError(status === 403 || status === 429 ? 'The site refuses automated readers.' : status >= 400 ? `The site answered with error ${status}.` : 'This address isn\'t a web page.')
    }
    return { url: address, html: await readBody(response, type) }
  }
  throw new SiteError('The site redirects too often.')
}

async function readBody(response: http.IncomingMessage, type: string) {
  const unzip = { gzip: createGunzip, deflate: createInflate, br: createBrotliDecompress }[response.headers['content-encoding'] ?? '']?.()
  if (unzip) response.on('error', (error) => unzip.destroy(error)).pipe(unzip)
  const chunks: Buffer[] = []
  let size = 0
  try { for await (const chunk of unzip ?? response) { chunks.push(chunk); if ((size += chunk.length) >= MOST_BYTES) break } } finally { response.destroy() }
  const bytes = Buffer.concat(chunks).subarray(0, MOST_BYTES)
  const charset = /charset\s*=\s*["']?([\w-]+)/i
  const name = (charset.exec(type) ?? charset.exec(bytes.subarray(0, 2048).toString('latin1')))?.[1] ?? 'utf-8'
  try { return new TextDecoder(name).decode(bytes) } catch { return new TextDecoder().decode(bytes) }
}

const SKIP = new Set(['script', 'style', 'noscript', 'template', 'svg', 'nav', 'footer', 'title'])
const BLOCK = new Set(['br', 'p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'td', 'tr'])
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Collects the title, the readable text and the links in one pass, without building a page tree. */
function readHtml(html: string) {
  const links: { href: string; text: string }[] = []
  let title: string | null = null, text = '', skipping = 0, inTitle = false, link: typeof links[number] | null = null
  const parser = new Parser({
    onopentag(name, { href }) {
      if (name === 'title' && title === null) { title = ''; inTitle = true }
      if (name === 'a' && href) links.push(link = { href, text: '' })
      if (SKIP.has(name)) skipping++
      if (BLOCK.has(name)) text += '\n'
    },
    ontext(part) {
      if (inTitle) title += part
      if (link) link.text += part
      if (!skipping) text += part
    },
    onclosetag(name) {
      if (name === 'title') inTitle = false
      if (name === 'a') link = null
      if (SKIP.has(name)) skipping--
      if (BLOCK.has(name)) text += '\n'
    },
  })
  // A page can be built to take minutes, for example with very deep nesting. Normal pages take far less than a second.
  const began = Date.now()
  for (let at = 0; at < html.length && Date.now() - began < 1000; at += 16_384) parser.write(html.slice(at, at + 16_384))
  return { title: oneLine(title ?? ''), text: text.split('\n').map(oneLine).filter(Boolean).join('\n'), links }
}

const site = (url: string) => new URL(url).host.replace(/^www\./, '')

export async function load(start: string, signal: AbortSignal, allowed = isPublic): ReturnType<Load> {
  const { url, html } = await download(readAddress(start), AbortSignal.any([signal, AbortSignal.timeout(12_000)]), allowed).catch((error) => {
    signal.throwIfAborted()
    throw error instanceof SiteError ? error : new SiteError("Scout couldn't reach this website. Check the address.")
  })
  const { title, text, links: found } = readHtml(html)
  const seen = new Set([url.replace(/\/$/, '')])
  const links: Link[] = []
  for (const { href, text } of found) {
    if (links.length >= 80) break
    let link: URL
    try { link = new URL(href, url) } catch { continue }
    link.hash = ''; link.search = ''
    if (seen.has(link.href.replace(/\/$/, '')) || site(link.href) !== site(url) || /\.(pdf|jpe?g|png|gif|svg|webp|zip|mp4|docx?|xlsx?)$/i.test(link.pathname)) continue
    seen.add(link.href.replace(/\/$/, ''))
    links.push({ number: links.length + 1, url: link.href, text: oneLine(text).slice(0, 80) })
  }
  return { page: { url, title, text: text.slice(0, 8000) }, links }
}
