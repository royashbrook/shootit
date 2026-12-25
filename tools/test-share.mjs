// a shared link unfurls with a picture: the page head carries the eight share
// tags once each, the card image is in the served folder at its stated size,
// and it stays out of the offline shell (nothing in the game uses it).
//
//   node tools/test-share.mjs
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname
const read = f => readFileSync(join(ROOT, f), 'utf8')
let failed = 0
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failed++
}

const HOST = 'https://shootit.royashbrook.com'
const SHARE = {
  'og:title': 'Shoot It',
  'og:description': 'grow your crowd through maths gates and pop the slimes.',
  'og:url': `${HOST}/`,
  'og:type': 'website',
  'og:image': `${HOST}/og.png`,
  'og:image:width': '1280',
  'og:image:height': '640',
  'twitter:card': 'summary_large_image',
}

// each tag on one line, so a line reader finds it the same way an unfurler does
const html = read('index.html')
const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))
const metas = head.split('\n').filter(line => /<meta\b/.test(line)).map(line => ({
  key: line.match(/\b(?:property|name)="([^"]*)"/)?.[1],
  content: line.match(/\bcontent="([^"]*)"/)?.[1],
}))
for (const [key, content] of Object.entries(SHARE)) {
  const found = metas.filter(m => m.key === key)
  check(found.length === 1 && found[0].content === content, `${key} once, as ${JSON.stringify(content)} (found ${JSON.stringify(found.map(m => m.content))})`)
}
const social = metas.filter(m => /^(og|twitter):/.test(m.key ?? '')).length
check(social === Object.keys(SHARE).length, `exactly ${Object.keys(SHARE).length} og/twitter tags (found ${social})`)

// the repo root is the served folder: the card must be there and not ignored
const card = join(ROOT, 'og.png')
check(existsSync(card), 'og.png sits in the served folder')
if (existsSync(card)) {
  const png = readFileSync(card)
  check(png.toString('hex', 0, 8) === '89504e470d0a1a0a', 'og.png is a png')
  const size = `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
  check(size === `${SHARE['og:image:width']}x${SHARE['og:image:height']}`, `og.png is the size its tags say (${size})`)
}
const ignored = read('.assetsignore').split('\n').map(l => l.trim()).filter(Boolean)
  .map(p => new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`))
check(!ignored.some(re => re.test('og.png')), 'og.png is not in .assetsignore, so it deploys')

// the offline shell is a hand-written list: the card is not in it
const shell = read('sw.js').match(/const SHELL = \[([\s\S]*?)\]/)?.[1] ?? ''
check(shell.includes("'./icon-192.png'"), 'the shell list was found')
check(!shell.includes('og.png'), 'og.png stays out of the offline shell')

console.log(failed ? `\n${failed} check(s) failed` : '\nshare: all checks passed')
process.exit(failed ? 1 : 0)
