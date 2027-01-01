// Gera os SVGs animados do README a partir dos dados públicos do GitHub.
// Uso: GITHUB_TOKEN=... node scripts/generate.mjs
import fs from 'node:fs'
import { createHash } from 'node:crypto'

// ---------- edite aqui ----------
const USER = 'Zelphh'
const NAME = 'MATHEUS'
const ROLE = 'TypeScript and Rust developer'
// Sem `description`, usa a descrição do repositório. Ao trocar, ajuste os links no README.md.
const PROJECTS = [
  { name: 'whats-recap', description: 'App de desktop que lê o export do WhatsApp e devolve a conversa em números.' },
  { name: 'Spatium', description: 'App de desktop para cronometrar e categorizar horas de foco.' },
  { name: 'dscommerce', description: 'API REST de e-commerce com login JWT, papéis e um front-end para demonstrar.' },
  { name: 'conway-s-game', description: 'Autômato celular em Pygame com o tabuleiro editável enquanto roda.' },
]
const LINKS = ['LinkedIn', 'Instagram']
const C = {
  card: '#0d1117', border: '#30363d', tile: '#161b22',
  text: '#e6edf3', muted: '#8b949e',
  accent: '#3fb950', bright: '#7ee787',
  levels: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'],
  langs: ['#2ea043', '#e6edf3', '#7ee787', '#0b6b31', '#6e7681'],
}
const CYCLE = 12 // segundos até cada bloco se redesenhar
// --------------------------------

const asset = f => new URL(`./assets/${f}`, import.meta.url)
const OUT = new URL('../assets/', import.meta.url)
const icons = JSON.parse(fs.readFileSync(asset('icons.json'), 'utf8'))
const font = w => fs.readFileSync(asset(`jetbrains-mono-${w}.woff2`)).toString('base64')

const token = process.env.GITHUB_TOKEN
if (!token) throw new Error('Defina GITHUB_TOKEN')
const query = `query($u:String!){user(login:$u){createdAt
  contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions
    contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,orderBy:{field:PUSHED_AT,direction:DESC}){totalCount
    nodes{name description stargazerCount pushedAt primaryLanguage{name} languages(first:20){edges{size node{name}}}}}}}`
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme' },
  body: JSON.stringify({ query, variables: { u: USER } }),
})
const json = await res.json()
if (!json.data?.user) throw new Error(`GitHub respondeu ${res.status}: ${JSON.stringify(json.errors ?? json)}`)
const user = json.data.user
const contrib = user.contributionsCollection
const repos = user.repositories.nodes
const weeks = contrib.contributionCalendar.weeks
const days = weeks.flatMap(w => w.contributionDays)
const total = contrib.contributionCalendar.totalContributions

// ---------- utilidades ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
let seed = 7
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const day = d => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const text = (x, y, s, o = {}) =>
  `<text x="${x}" y="${y}" fill="${o.fill ?? C.text}" font-size="${o.size ?? 12}"${o.bold ? ' font-weight="700"' : ''}${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.cls ? ` class="${o.cls}"` : ''}${o.delay != null ? ` style="animation-delay:${o.delay.toFixed(2)}s"` : ''} xml:space="preserve">${o.raw ? s : esc(s)}</text>`
const rect = (x, y, w, h, fill, extra = '', r = 1.5) =>
  `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`
const anim = (cls, delay, inner = '') => `class="${cls}" style="animation-delay:${delay.toFixed(2)}s${inner}"`
const g = (cls, delay, body) => `<g ${anim(cls, delay)}>${body}</g>`
const title = (label, cmd, x = 24, delay = 0) =>
  g('f', delay, rect(x, 23, 10, 10, C.accent, '', 2) + text(x + 18, 33, label, { bold: 1, size: 14 }) +
    (cmd ? text(x + 18 + label.length * 8.4 + 12, 33, cmd, { fill: C.muted }) : ''))

// f = some e volta; flip = gira; pop = bloco que cai no lugar; todas começam visíveis.
const CSS = `
text{font-family:'JB',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.f,.flip,.pop{animation:f ${CYCLE}s linear infinite}
.flip{animation-name:flip;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}
@keyframes f{0%{opacity:1}4%{opacity:0}17%{opacity:0}21%,100%{opacity:1}}
@keyframes flip{0%{opacity:1;transform:scaleX(1)}3%{opacity:0;transform:scaleX(0)}15%{opacity:0;transform:scaleX(0)}20%,100%{opacity:1;transform:scaleX(1)}}
@keyframes pop{0%{opacity:1;transform:none}3%{opacity:0;transform:none}15%{opacity:0;transform:translateY(-14px)}19%,100%{opacity:1;transform:none}}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
.blink{animation:blink 2.4s ease-in-out infinite}
`
fs.mkdirSync(OUT, { recursive: true })
function save(name, w, h, label, body, { css = '', start = 0, frame = true } = {}) {
  const fonts = [400, 700].map(x => `@font-face{font-family:'JB';font-weight:${x};src:url(data:font/woff2;base64,${font(x)}) format('woff2')}`).join('')
  const shifted = body.replace(/animation-delay:([\d.]+)s/g, (_, d) => `animation-delay:${(+d + start).toFixed(2)}s`)
  fs.writeFileSync(new URL(`${name}.svg`, OUT),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><style>${fonts}${CSS}${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}.noise{opacity:0}}</style>` +
    (frame ? `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="9" fill="${C.card}" stroke="${C.border}"/>` : '') + shifted + '</svg>\n')
}

// ---------- hero ----------
{
  let out = ''
  const GLYPH = {
    A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111',
    D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
    G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '11111 00100 00100 00100 00100 00100 11111',
    J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
    M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
    P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
    S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
    V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
    Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111', ' ': '00000 00000 00000 00000 00000 00000 00000',
  }
  const cols = NAME.length * 6 - 1, P = Math.min(16, 653 / cols), S = +(P - 1.9).toFixed(2)
  for (let c = 0; c < cols; c++) {
    const k = c / cols
    let letter = '', noise = ''
    for (let r = 0; r < 7; r++) {
      const x = 24 + c * P, y = 28 + r * P
      if (c % 6 < 5 && GLYPH[NAME[Math.floor(c / 6)]].split(' ')[r][c % 6] === '1') letter += rect(x, y, S, S, 'currentColor')
      if (rnd() < .78) noise += rect(x, y, S, S, [...C.levels.slice(1), C.bright][Math.floor(rnd() ** 1.3 * 5)])
    }
    out += `<g ${anim('ltr', k * 1.6)}>${letter}</g>`
    // o ruído aparece inteiro de uma vez e some coluna a coluna
    const show = 1.7 / CYCLE * 100, hide = (3.2 + k * 1.9) / CYCLE * 100
    out += `<g class="noise" style="animation-name:n${c}">${noise}</g>`
    save.noise = (save.noise ?? '') + `@keyframes n${c}{0%,${show.toFixed(2)}%{opacity:0}${(show + .6).toFixed(2)}%,${hide.toFixed(2)}%{opacity:1}${(hide + 1.5).toFixed(2)}%,100%{opacity:0}}`
  }
  out += text(24, +(28 + 7 * P + 29).toFixed(1), ROLE, { bold: 1, size: 15, cls: 'role' })
  save('hero', 700, Math.round(28 + 7 * P + 54), `${NAME}, ${ROLE}`, out, { css: `
.ltr{color:${C.levels[3]};animation:ltr ${CYCLE}s linear infinite}
@keyframes ltr{0%{opacity:1}3%,26%{opacity:0;color:${C.bright}}28%{opacity:1;color:${C.bright}}34%{color:${C.levels[3]}}52%{color:${C.levels[3]}}54%{color:${C.bright}}58%,100%{opacity:1;color:${C.levels[3]}}}
.noise{opacity:0;animation:n0 ${CYCLE}s linear infinite}
.role{animation:role ${CYCLE}s linear infinite}
@keyframes role{0%,24%{opacity:1}26%,38%{opacity:0}41%,100%{opacity:1}}${save.noise}` })
}

// ---------- sequências ----------
const last = days[days.length - 1].date
const runs = []
for (const d of days) {
  const r = runs[runs.length - 1]
  if (d.contributionCount) r?.open ? (r.n++, r.to = d.date) : runs.push({ open: true, n: 1, from: d.date, to: d.date })
  else if (r) r.open = false
}
const longest = runs.reduce((a, b) => (b.n >= (a?.n ?? 0) ? b : a), null) ?? { n: 0 }
const tail = runs[runs.length - 1]
const current = tail && (Date.parse(last) - Date.parse(tail.to)) / 864e5 <= 1 ? tail : { n: 0 }
const range = r => (r.n ? `${day(r.from)} - ${day(r.to)}` : '-')

// ---------- about ----------
{
  const ago = iso => {
    const n = Math.round((Date.parse(last) - Date.parse(iso.slice(0, 10))) / 864e5)
    return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 30 ? `${n} days ago` : `${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`
  }
  const recent = repos.filter(r => r.name !== USER).slice(0, 3)
  const rows = [
    ...recent.map((r, i) => [`${i ? 'worked' : 'working'} on ${r.name}`, ago(r.pushedAt)]),
    [`made ${total} contributions in the last year`, last.slice(0, 4)],
    ...(longest.n ? [[`kept a ${longest.n} day streak going`, `${MONTHS[+longest.to.slice(5, 7) - 1]} ${longest.to.slice(0, 4)}`]] : []),
    [`init: ${ROLE}`, `since ${user.createdAt.slice(0, 4)}`],
  ]
  let out = title('about', 'git log --graph')
  rows.forEach(([msg, when], i) => {
    const y = 72 + i * 29.5, hash = createHash('sha1').update(msg).digest('hex').slice(0, 7)
    const line = i < rows.length - 1 ? `<path d="M33.5 ${y + 1}v24" stroke="${C.levels[3]}" stroke-width="2"/>` : ''
    const node = i ? rect(28, y - 9.5, 11, 11, C.levels[3], '', 2.5) : `<rect x="28" y="${y - 10}" width="11" height="11" rx="2.5" fill="none" stroke="${C.accent}" stroke-width="2"/>`
    out += g('f', .2 + i * .3, line + node +
      text(57, y, `<tspan fill="${C.muted}">${hash}</tspan> ${i ? '' : `<tspan fill="${C.accent}">(HEAD → main)</tspan> `}<tspan font-weight="700">${esc(msg)}</tspan>`, { raw: 1 }) +
      text(676, y, when, { fill: C.muted, size: 10.5, anchor: 'end' }))
  })
  save('about', 700, 72 + rows.length * 29.5 - 5, `About: ${rows.map(r => r[0]).join('; ')}`, out, { start: 3 })
}

// ---------- linguagens ----------
const size = {}
for (const r of repos) for (const e of r.languages.edges) size[e.node.name] = (size[e.node.name] ?? 0) + e.size
const ranked = Object.entries(size).sort((a, b) => b[1] - a[1])

// ---------- stack ----------
{
  const list = ranked.map(([n]) => n).filter(n => icons[n])
  let out = title('stack', `ls ~/stack | wc -l  ${list.length}`)
  list.forEach((n, i) => {
    const x = 27 + (i % 8) * 81.6, y = 50 + Math.floor(i / 8) * 78.5
    out += g('flip', .2 + i * .15, rect(x, y, 75, 72, C.tile, '', 7) +
      `<path transform="translate(${x + 23.5} ${y + 11}) scale(1.17)" fill="${icons[n].color}" d="${icons[n].d}"/>` +
      text(x + 37.5, y + 59, n, { size: 10, bold: 1, anchor: 'middle' }))
  })
  save('stack', 700, 64 + Math.ceil(list.length / 8) * 78.5, `Stack: ${list.join(', ')}`, out, { start: 4 })
}

// ---------- stats + languages ----------
{
  const stats = [['commits', contrib.totalCommitContributions], ['PRs', contrib.totalPullRequestContributions], ['issues', contrib.totalIssueContributions],
    ['stars', repos.reduce((a, r) => a + r.stargazerCount, 0)], ['repos', user.repositories.totalCount]]
  const max = Math.log1p(Math.max(1, ...stats.map(s => s[1])))
  let out = title('stats', 'log scale')
  stats.forEach(([label, v], i) => {
    const x = 24 + i * 76.7, n = v ? Math.max(1, Math.round(12.6 * Math.log1p(v) / max)) : 0
    for (let k = 0; k < n; k++)
      out += `<g ${anim('pop', .2 + i * .25 + k * .07)}>${rect(x, 169 - k * 7.9, 47, 7, k === n - 1 ? C.bright : k < n * .4 ? C.levels[2] : C.levels[3], '', 1)}</g>`
    out += text(x + 23.5, 160 - Math.max(0, n - 1) * 7.9 + (n ? 2 : 8), v, { bold: 1, size: 14, anchor: 'middle', cls: 'f', delay: .3 + i * .25 })
    out += text(x + 23.5, 196, label, { size: 11, fill: C.muted, anchor: 'middle' })
  })
  const top = ranked.slice(0, 5), sum = top.reduce((a, l) => a + l[1], 0) || 1
  const pct = top.map(([, s]) => Math.floor(s / sum * 100))
  const order = top.map(([, s], i) => [s / sum * 100 % 1, i]).sort((a, b) => b[0] - a[0])
  for (let k = 0, miss = 100 - pct.reduce((a, b) => a + b, 0); k < miss && order.length; k++) pct[order[k % order.length][1]]++
  out += title('languages', '', 432)
  const cells = pct.flatMap((p, i) => Array(p).fill(i))
  for (let r = 0; r < Math.ceil(cells.length / 10); r++) for (let c = 0; c < 10; c++) {
    const i = cells[r * 10 + c]
    if (i != null) out += `<g ${anim('pop', .3 + r * .18 + c * .02)}>${rect(432 + c * 13.4, 52 + r * 13.4, 12, 12, C.langs[i], '', 2)}</g>`
  }
  top.forEach(([n], i) => {
    const y = 63 + i * 23
    out += g('f', .4 + i * .3, rect(579, y - 8, 9, 9, C.langs[i], '', 2) + text(594, y, n, { size: 10, bold: 1 }) + text(684, y, `${pct[i]}%`, { size: 10, fill: C.muted, anchor: 'end' }))
  })
  save('stats', 700, 218, `Stats: ${stats.map(s => s.join(' ')).join(', ')}. Languages: ${top.map(([n], i) => `${n} ${pct[i]}%`).join(', ')}`, out, { start: 4.6 })
}

// ---------- streak ----------
{
  const LV = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }
  const P = 9.4, X = 52, Y = 78
  let out = title('streak', '')
  ;['Mon', 'Wed', 'Fri'].forEach((d, i) => { out += text(45, Y + 7 + (1 + i * 2) * P, d, { size: 8.5, anchor: 'end', fill: C.muted }) })
  let seen = '', lastX = -99
  weeks.forEach((w, c) => {
    const m = w.contributionDays[0].date.slice(5, 7), x = X + c * P
    if (m !== seen && +w.contributionDays[0].date.slice(8) <= 7 && x - lastX > 24 && c < weeks.length - 1) { out += text(x, 69, MONTHS[+m - 1], { size: 8.5, fill: C.muted }); lastX = x }
    seen = m
    let col = ''
    for (const d of w.contributionDays) {
      const inLong = longest.n > 1 && d.date >= longest.from && d.date <= longest.to
      const hot = inLong ? `stroke="${C.bright}" stroke-width="1"` : d.date === last ? `stroke="${C.text}" stroke-width="1"` : ''
      const o = hot ? .5 : 0
      col += rect(x + o, Y + d.weekday * P + o, 8 - 2 * o, 8 - 2 * o, inLong ? C.levels[4] : C.levels[LV[d.contributionLevel]], hot)
    }
    out += g('f', .2 + c * .035, col)
  })
  const side = [[36, total, 'in the last year', '', C.accent], [83, plural(current.n, 'day'), 'current streak', range(current), C.text], [131, plural(longest.n, 'day'), 'longest streak', range(longest), C.text]]
  side.forEach(([y, big, a, b, fill], i) => {
    out += g('f', .6 + i * .5, text(574, y, big, { size: 14, bold: 1, fill }) + text(574, y + 13, a, { size: 8.5, fill: C.muted }) + (b ? text(574, y + 24, b, { size: 8.5, fill: C.muted }) : ''))
  })
  save('streak', 700, 172, `${total} contributions in the last year, current streak ${plural(current.n, 'day')}, longest streak ${plural(longest.n, 'day')}`, out, { start: 2 })
}

// ---------- projects ----------
save('projects', 700, 48, 'Projects', `<g transform="translate(0 -4)">${title('projects', 'gh repo list')}</g>`, { start: 2.6 })
const REPO_ICON = 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z'
const STAR = 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z'
function wrap(s, width, lines) {
  const out = ['']
  for (const w of s.trim().split(/\s+/)) {
    if ((out[out.length - 1] + ' ' + w).trim().length > width) out.push('')
    out[out.length - 1] = (out[out.length - 1] + ' ' + w).trim()
  }
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, width - 1) + '…' }
  return out
}
PROJECTS.forEach(({ name, description }, i) => {
  const r = repos.find(x => x.name === name)
  if (!r) throw new Error(`Repositório não encontrado: ${name}`)
  const about = description ?? r.description ?? 'No description yet.'
  let out = g('f', .1, `<path transform="translate(18 19)" fill="${C.muted}" d="${REPO_ICON}"/>` + text(40, 32, name, { size: 14, bold: 1, fill: C.accent }) + text(40 + name.length * 8.4 + 11, 32, 'Public', { size: 9.5, fill: C.muted }))
  for (let k = 0; k < 4; k++) out += `<g ${anim('blink', k * .35)}>${rect(285 + k * 9.8, 24, 8, 8, C.levels[[3, 4, 2, 3][k]])}</g>`
  wrap(about, 45, 2).forEach((l, k) => { out += text(19, 59 + k * 17, l, { size: 10.5, fill: C.muted, cls: 'f', delay: .3 + k * .15 }) })
  const lang = r.primaryLanguage?.name, x = lang ? 33 + lang.length * 6.3 + 14 : 19
  out += g('f', .6, (lang ? `<circle cx="23" cy="107" r="4.5" fill="${icons[lang]?.color ?? C.accent}"/>` + text(33, 110.5, lang, { size: 10.5, bold: 1 }) : '') +
    `<path transform="translate(${x} 102) scale(.6)" fill="${C.text}" d="${STAR}"/>` + text(x + 14, 110.5, r.stargazerCount, { size: 10.5, bold: 1 }))
  save(`project-${i + 1}`, 342, 130, `${name}: ${about}`, out, { start: 2.8 + i * .2 })
})

// ---------- links ----------
LINKS.forEach((n, i) => {
  const w = 168, tw = n.length * 7.8, x = (w - tw - 26) / 2
  let out = `<path transform="translate(${x} 15) scale(.78)" fill="${C.text}" d="${icons[n].d}"/>` + text(x + 27, 29, n, { size: 13, bold: 1 })
  for (let k = 0; k < Math.floor(tw / 6); k++) out += `<g ${anim('blink', k * .15)}>${rect(x + 27 + k * 6, 35, 4.8, 2.4, k > tw / 6 - 3 ? C.bright : C.levels[3], '', .8)}</g>`
  save(`link-${n.toLowerCase()}`, w, 50, n, g('f', i * .15, out), { start: 3.2 })
})

// ---------- push ----------
{
  const cmd = 'git push origin main'
  let out = text(24, 34, '$', { size: 14, bold: 1, fill: C.accent })
  ;[...cmd].forEach((ch, i) => { if (ch !== ' ') out += text(+(41 + i * 8.4).toFixed(1), 34, ch, { size: 14, bold: 1, cls: 'f', delay: i * .06 }) })
  out += text(24, 57, `Writing objects: 100% (${total}/${total}), done.`, { size: 11.5, fill: C.muted, cls: 'f', delay: .9 })
  for (let k = 0; k < 47; k++) out += `<g ${anim('f', 1 + k * .03)}>${rect(24 + k * 10.75, 71, 9.5, 9.5, k > 37 ? C.bright : C.levels[3], '', 2)}</g>`
  out += text(676, 80, 'Everything up-to-date', { size: 10.5, fill: C.accent, anchor: 'end', cls: 'f', delay: 2.5 })
  save('push', 700, 106, 'git push origin main: everything up-to-date', out, { start: 3.6 })
}
console.log(`SVGs gerados: ${total} contribuições, ${repos.length} repositórios`)
