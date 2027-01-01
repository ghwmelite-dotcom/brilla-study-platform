import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Run after prerendering. Static lessons intentionally strip application scripts.
// The production origin check also protects direct visits to Pages deployment URLs.
export async function installGoogleTag(root, headers) {
  const xml = await readFile(join(root, 'sitemap.xml'), 'utf8')
  const pages = [...xml.matchAll(/<loc>https:\/\/brillaprep\.org(\/[a-z0-9/-]*)<\/loc>/g)].map(m => m[1])
  if (!pages.includes('/') || !pages.includes('/readiness')) throw Error('Missing analytics page list')
  const source = (await readFile(new URL('./google-tag.js', import.meta.url), 'utf8'))
    .replaceAll('\r\n','\n').trim().replace('/* PUBLIC_PATHS */', JSON.stringify([...pages, '/terms', '/privacy']))
  const hash = createHash('sha256').update(source).digest('base64')
  const tag = '<script id="brilla-google-tag">' + source + '</script>'
  const policy = headers.replace("script-src 'self'", "script-src 'self' 'sha256-"+hash+"'")
    .replace("frame-src https://challenges.cloudflare.com", "frame-src https://brillaprep.org/google-measure https://www.brillaprep.org/google-measure https://challenges.cloudflare.com")
  if (!policy.includes(hash) || !policy.includes('https://brillaprep.org/google-measure')) throw Error('Missing analytics CSP')
  const files = (await readdir(root, { recursive:true })).filter(file=>file.endsWith('.html'))
  for (const file of files) {
    const path = join(root, file)
    const raw = await readFile(path, 'utf8')
    const html = raw.replace(/<script id="brilla-google-tag">[\s\S]*?<\/script>/g,'')
    if (!/<head>/i.test(html) || /googletagmanager\.com\/(?:gtm\.js|gtag\/js)|\bGTM-[A-Z0-9]{6,}/.test(html)) {
      throw Error('Check for missing head or duplicate Google tag in '+file)
    }
    // Keep the charset declaration within the first 1024 bytes.
    const result = html.replace(/<head>(?:\s*<meta charset=[^>]*>)?/i, head => head + tag)
    if (result !== raw) await writeFile(path, result)
  }
  console.log('Google tag installed on '+files.length+' HTML documents')
  return policy
}
