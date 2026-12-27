// PROTOTYPE: reads a company site.
// shortcut: only blocks obvious private addresses and ignores robots.txt; the real build checks both (plan, Tasks 4 and 5).
import * as cheerio from 'cheerio'

export interface Page { url: string; title: string; text: string }
export interface Link { number: number; url: string; text: string }
export type Load = (url: string, signal: AbortSignal) => Promise<{ page: Page; links: Link[] }>

export function readAddress(input: string): string {
  const url = new URL(/^[a-z]+:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`)
  if (!/^https?:$/.test(url.protocol) || url.username || !url.hostname.includes('.') || /^[\d.]+$|^\[|\.(local|internal|localhost)$/.test(url.hostname)) throw new Error('not public')
  return url.href
}

const site = (url: string) => new URL(url).host.replace(/^www\./, '')

export const load: Load = async (url, signal) => {
  const ask = (address: string) => fetch(address, { headers: { 'user-agent': 'Scout/1.0' }, signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) })
  const address = readAddress(url)
  const response = await ask(address).catch((error) => {
    // Some sites only exist with www in front.
    if (error.cause?.code === 'ENOTFOUND' && !/\/\/www\./.test(address)) return ask(address.replace('//', '//www.'))
    throw error
  })
  if (!response.ok) throw new Error(response.status === 403 || response.status === 429 ? 'The site refuses automated readers.' : `The site answered with error ${response.status}.`)
  const $ = cheerio.load((await response.text()).slice(0, 2_000_000))
  const seen = new Set([response.url.replace(/\/$/, '')])
  const links: Link[] = []
  $('a[href]').each((_, a) => {
    try {
      const link = new URL($(a).attr('href')!, response.url)
      link.hash = ''; link.search = ''
      if (links.length >= 80 || seen.has(link.href.replace(/\/$/, '')) || site(link.href) !== site(response.url) || /\.(pdf|jpe?g|png|gif|svg|webp|zip|mp4|docx?|xlsx?)$/i.test(link.pathname)) return
      seen.add(link.href.replace(/\/$/, ''))
      links.push({ number: links.length + 1, url: link.href, text: $(a).text().replace(/\s+/g, ' ').trim().slice(0, 80) })
    } catch { /* not a link */ }
  })
  const title = $('title').first().text().trim()
  $('script, style, noscript, template, svg, nav, footer').remove()
  $('br, p, div, li, h1, h2, h3, h4, h5, h6, section, article, td, tr').append('\n')
  const text = $('body').text().split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, 8000)
  return { page: { url: response.url, title, text }, links }
}
