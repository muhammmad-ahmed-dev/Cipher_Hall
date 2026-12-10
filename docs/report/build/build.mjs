// Builds the designed PDF of the CipherHall project report.
//   source:  report.md (exported from the report doc) + report.config.json (group details)
//   figures: ../figures (diagrams as SVG, screenshots as PNG)
//   output:  ../CipherHall-Project-Report.pdf
// Two passes: the first PDF's bookmarks (Chrome makes one per heading) give each heading's page;
// the second pass prints the contents page with those numbers. Both passes lay out identically.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Marked } from 'marked'
import hljs from 'highlight.js'
import katex from 'katex'
import puppeteer from 'puppeteer-core'

const here = path.dirname(fileURLToPath(import.meta.url))
const FIGS = '../figures/'
const OUT = path.resolve(here, '../CipherHall-Project-Report.pdf')
const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)

const cfg = JSON.parse(fs.readFileSync(path.join(here, 'report.config.json'), 'utf8'))
const source = fs.readFileSync(path.join(here, 'report.md'), 'utf8').replace(/\r\n/g, '\n')

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ph = (label, value, cls = 'ph') => (value ? esc(value) : `<span class="${cls}">${esc(label)}</span>`)
const oneLine = (s) => s.replace(/\n+/g, ' ')
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// ---------------------------------------------------------------- figures

const FIGURES = {
  'System architecture': ['01-architecture.svg', 'diagram'],
  'Use case diagram': ['02-use-case.svg', 'diagram'],
  'DFD level 0': ['03-dfd-context.svg', 'diagram'],
  'DFD level 1 part A': ['04a-dfd-level1-a.svg', 'diagram'],
  'DFD level 1 part B': ['04b-dfd-level1-b.svg', 'diagram'],
  'ERD part A: catalog': ['05a-erd-catalog.svg', 'diagram tall'],
  'ERD part B: lesson content': ['05b-erd-lessons.svg', 'diagram tall'],
  'ERD part C: learning activity': ['05c-erd-learning.svg', 'diagram tall'],
  'ERD part D: engagement': ['05d-erd-engagement.svg', 'diagram tall'],
  'Database schema diagram': ['06-db-schema.svg', 'diagram'],
  'Landing page': ['ui-01-landing.png', 'shot'],
  'Sign-in page': ['ui-14-login.png', 'shot'],
  'Course catalog': ['ui-02-catalog.png', 'shot'],
  'Course page': ['ui-03-course.png', 'shot'],
  'Student dashboard': ['ui-04-dashboard.png', 'shot'],
  'Lesson player': ['ui-05-lesson.png', 'shot'],
  'Command palette': ['ui-06-palette.png', 'shot'],
  Leaderboard: ['ui-07-leaderboard.png', 'shot'],
  'Certificate verification': ['ui-08-verify.png', 'shot'],
  'Instructor studio': ['ui-09-studio.png', 'shot'],
  'Course editor': ['ui-10-editor.png', 'shot'],
  'Admin console overview': ['ui-11-admin.png', 'shot'],
  'Dashboard on a phone': ['ui-13-mobile.png', 'shot phone'],
  'Frontend navigation': ['07-navigation.svg', 'diagram'],
  'Component tree': ['08-components.svg', 'diagram'],
  'API request flow': ['09-api-flow.svg', 'diagram'],
  '403 page': ['ui-15-forbidden.png', 'shot'],
  'Recommender flow': ['10-ai-recommender.svg', 'diagram'],
  'Tutor flow': ['11-ai-tutor.svg', 'diagram'],
  'Recommender evaluation screen': ['ui-12-admin-ai.png', 'shot'],
  'Deployment and CI/CD': ['12-deployment.svg', 'diagram'],
}

const md = new Marked({ gfm: true })
const inline = (s) => md.parseInline(s)

function caption(label, text) {
  return `<figcaption><b>${esc(label)}</b> ${inline(text)}</figcaption>`
}

function figure(alt, cap) {
  const entry = FIGURES[alt]
  if (!entry) throw new Error(`No figure file mapped for "${alt}"`)
  const [file, cls] = entry
  const [, label, text] = cap.match(/^(Figure \w+\.)\s*([\s\S]*)$/) ?? [null, '', cap]
  return `<figure class="fig ${cls}"><div class="frame"><img src="${FIGS}${file}" alt="${esc(alt)}"></div>${caption(label, text)}</figure>`
}

// ---------------------------------------------------------------- charts (inline SVG)

function latencyChart() {
  const rows = [
    ['Health check (database round trip)', 3, 4],
    ['Leaderboard', 5, 5],
    ['Student enrollments', 9, 10],
    ['Lesson with sections and outline', 9, 35],
    ['Tutor answer, retrieval mode', 10, 12],
    ['AI recommendations (model cached)', 14, 16],
    ['Course detail with lessons', 14, 15],
    ['Catalog page (12 courses)', 16, 16],
    ['Full recommender evaluation', 97, 127],
  ]
  const W = 680, left = 222, plotW = 418, max = 40, top = 40, rowH = 27
  const H = top + rows.length * rowH + 34
  const x = (v) => left + (Math.min(v, max) / max) * plotW
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`
  s += `<rect x="${left}" y="10" width="10" height="10" rx="2" fill="#4d8dff"/><text x="${left + 16}" y="19" class="lg">Median</text>`
  s += `<line x1="${left + 84}" y1="8" x2="${left + 84}" y2="22" stroke="#ff5d5d" stroke-width="2.4"/><text x="${left + 92}" y="19" class="lg">95th percentile</text>`
  s += `<text x="${left + plotW}" y="19" class="lg mute" text-anchor="end">Target (NFR-05): under 300 ms</text>`
  for (let t = 0; t <= max; t += 10) {
    s += `<line x1="${x(t)}" y1="${top - 6}" x2="${x(t)}" y2="${top + rows.length * rowH}" stroke="#e3e6f0" stroke-width="1"/>`
    s += `<text x="${x(t)}" y="${top + rows.length * rowH + 15}" class="ax" text-anchor="middle">${t}</text>`
  }
  s += `<text x="${left + plotW / 2}" y="${H - 2}" class="ax" text-anchor="middle">Response time (ms), measured via 127.0.0.1</text>`
  rows.forEach(([label, med, p95], i) => {
    const cy = top + i * rowH + rowH / 2
    const cut = p95 > max
    s += `<text x="${left - 12}" y="${cy + 4}" class="lb" text-anchor="end">${esc(label)}</text>`
    s += `<rect x="${left}" y="${cy - 6.5}" width="${x(med) - left}" height="13" rx="2.5" fill="${cut ? '#2f6eea' : '#4d8dff'}"/>`
    if (cut) {
      const bx = left + plotW - 150
      s += `<path d="M${bx} ${cy + 9} l6 -18 M${bx + 6} ${cy + 9} l6 -18" stroke="#fff" stroke-width="2.6"/>`
      s += `<text x="${left + plotW - 8}" y="${cy + 4}" class="in" text-anchor="end">${med} ms · p95 ${p95} ms</text>`
    } else {
      s += `<line x1="${x(p95)}" y1="${cy - 9}" x2="${x(p95)}" y2="${cy + 9}" stroke="#ff5d5d" stroke-width="2.4" stroke-linecap="round"/>`
      s += `<text x="${Math.max(x(p95), x(med)) + 8}" y="${cy + 4}" class="val">${med} ms${p95 !== med ? ` · p95 ${p95}` : ''}</text>`
    }
  })
  return s + '</svg>'
}

function evaluationChart() {
  const ks = ['k = 3', 'k = 5', 'k = 10']
  const panels = [
    ['Hit rate at k', [0.545, 0.636, 0.667], [0.152, 0.182, 0.333]],
    ['Catalog coverage at k', [0.644, 0.78, 0.915], [0.102, 0.153, 0.237]],
  ]
  const W = 680, H = 250, pw = 300, gap = 60, top = 52, ph_ = 150, left0 = 30
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`
  s += `<rect x="${left0}" y="10" width="10" height="10" rx="2" fill="#4d8dff"/><text x="${left0 + 16}" y="19" class="lg">CipherHall recommender</text>`
  s += `<rect x="${left0 + 170}" y="10" width="10" height="10" rx="2" fill="#c5cadc"/><text x="${left0 + 186}" y="19" class="lg">Popularity baseline</text>`
  panels.forEach(([title, model, base], p) => {
    const ox = left0 + p * (pw + gap)
    const y = (v) => top + ph_ - v * ph_
    s += `<text x="${ox}" y="${top - 12}" class="pt">${title}</text>`
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      s += `<line x1="${ox + 26}" y1="${y(t)}" x2="${ox + pw}" y2="${y(t)}" stroke="${t ? '#e3e6f0' : '#b9bfd3'}"/>`
      s += `<text x="${ox + 20}" y="${y(t) + 3.5}" class="ax" text-anchor="end">${t * 100}%</text>`
    }
    const gw = (pw - 26) / 3
    ks.forEach((k, i) => {
      const gx = ox + 26 + i * gw + gw / 2
      ;[[model[i], '#4d8dff', -1], [base[i], '#c5cadc', 1]].forEach(([v, c, side]) => {
        const bx = gx + (side < 0 ? -30 : 2)
        s += `<rect x="${bx}" y="${y(v)}" width="28" height="${y(0) - y(v)}" rx="2.5" fill="${c}"/>`
        s += `<text x="${bx + 14}" y="${y(v) - 5}" class="val" text-anchor="middle">${Math.round(v * 100)}%</text>`
      })
      s += `<text x="${gx}" y="${y(0) + 16}" class="ax" text-anchor="middle">${k}</text>`
    })
  })
  return s + '</svg>'
}

const chartFigure = (svg, label, text) => `<figure class="fig chartfig"><div class="frame">${svg}</div>${caption(label, text)}</figure>`

// ---------------------------------------------------------------- markdown preparation

function fillPlaceholders(s) {
  const m = cfg.members ?? []
  const api = (cfg.apiUrl ?? '').replace(/\/$/, '')
  return s
    .replace(/\*\*\\\[Group number\\\]\*\*/g, ph('Group number', cfg.groupNumber))
    .replace(/\*\*\\\[Instructor name\\\]\*\*/g, ph('Instructor name', cfg.instructor))
    .replace(/\*\*\\\[Semester, e\.g\. Fall 2026\\\]\*\*/g, ph('Semester', cfg.semester))
    .replace(/\*\*\\\[Member (\d) name\\\]\*\*/g, (_, n) => ph(`Member ${n} name`, m[n - 1]?.name))
    .replace(/\*\*\\\[Repository URL\\\]\*\*/g, ph('Repository URL', cfg.repositoryUrl))
    .replace(/\*\*\\\[Web URL\\\]\*\*/g, ph('Web URL', cfg.webUrl))
    .replace(/\*\*\\\[API URL\\\](\/api\/\w+)\*\*/g, (_, p) => (api ? esc(api + p) : `<span class="ph">API URL</span>${p}`))
    .replace(/\*\*\\\[API URL\\\]\*\*/g, ph('API URL', cfg.apiUrl))
}

function evidenceSlots(s) {
  let n = 0
  return s.replace(/\*\*\\\[Insert screenshots: ([^\n]*?)\.?\\\]\*\*/g, (_, what) => {
    const key = n++ === 0 ? 'appendixB' : 'appendixC'
    const shots = cfg[key] ?? []
    if (shots.length) {
      return shots.map((f, i) => `<figure class="fig shot"><div class="frame"><img src="${pathToFileURL(path.resolve(here, f)).href}" alt="Evidence ${i + 1}"></div></figure>`).join('')
    }
    return `<div class="slot"><div class="slot-t">Screenshots to insert</div><div>${inline(what)}.</div></div>`
  })
}

function prepare() {
  const parts = source.split(/\n(?=## )/)
  const titlePart = parts.find((p) => p.startsWith('## 1. Title page')) ?? ''
  const marker = '**Deliverables at a glance**'
  const deliverables = fillPlaceholders(titlePart.slice(titlePart.indexOf(marker) + marker.length).trim())
  let body = parts.filter((p) => p.startsWith('## ') && !p.startsWith('## 1. Title page') && !p.startsWith('## Contents')).join('\n')
  body = fillPlaceholders(body)
  body = evidenceSlots(body)

  body = body.replace(/&#91;image: (.+?)\\\]\n\n\*(Figure [^\n]*)\*\n/g, (_, alt, cap) => figure(alt, cap) + '\n')
  if (body.includes('&#91;image:')) throw new Error('An image placeholder has no caption or no mapping')

  body = body.replace(/&#91;embedded content: ([^\n]*?)\\\]/, (_, c) =>
    chartFigure(latencyChart(), 'Chart 1.', `API response times, median and 95th percentile. ${c}. The evaluation row is cut at 40 ms to keep the other bars readable.`))
  body = body.replace(/\nMean reciprocal rank:/, '\n' + chartFigure(evaluationChart(), 'Chart 2.', 'Leave-one-out evaluation on the running system (33 students, 59 courses): the recommender against a popularity baseline.') + '\n\nMean reciprocal rank:')

  body = body.replace(/## 2\. Abstract\n\n([\s\S]*?)\n\n\*\*Keywords:\*\* ([^\n]*)\n/, (_, abs, kw) =>
    `## 2. Abstract\n\n<div class="abstract">${oneLine(md.parse(abs))}</div>\n\n<div class="kw"><span class="kwl">Keywords</span>${kw.replace(/\.$/, '').split(/,\s*/).map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</div>\n`)
  return { body, deliverables }
}

// ---------------------------------------------------------------- rendering markdown to HTML

const LANG = { typescript: 'TypeScript', javascript: 'JavaScript', bash: 'Shell', sql: 'SQL', json: 'JSON', yaml: 'YAML' }

function renderBody(body, pass) {
  const toc = []
  let n = 0
  const r = new Marked({ gfm: true })
  r.use({
    renderer: {
      heading({ text, depth }) {
        const plain = text.replace(/\\/g, '')
        const i = ++n
        const id = `h${i}`
        if (depth === 2) {
          const m = plain.match(/^(\d+)\.\s+(.*)$/)
          const num = m ? m[1].padStart(2, '0') : ''
          const title = m ? m[2] : plain
          toc.push({ level: 2, num: m ? m[1] : '', title, id, i })
          return `<header class="opener" id="${id}" data-sec="${slug(title)}"><div class="eyebrow">Section ${num}</div><h2>${esc(title)}</h2><div class="split"></div><div class="ghost">${num}</div></header>\n`
        }
        if (depth === 3) {
          const m = plain.match(/^(\d+\.\d+|Appendix [A-Z]\.)\s+(.*)$/)
          const brk = /^Appendix [FGH]\./.test(plain) ? ' class="brk"' : ''
          toc.push({ level: 3, num: m ? m[1].replace(/\.$/, '') : '', title: m ? m[2] : plain, id, i })
          return `<h3 id="${id}"${brk}>${m ? `<span class="n">${esc(m[1].replace(/\.$/, ''))}</span>` : ''}${esc(m ? m[2] : plain)}</h3>\n`
        }
        return `<h${depth} id="${id}">${esc(plain)}</h${depth}>\n`
      },
      code({ text, lang }) {
        const l = (lang ?? '').toLowerCase()
        if (l === 'latex') return `<div class="formula">${katex.renderToString(text, { displayMode: true, throwOnError: false })}</div>\n`
        const html = l && hljs.getLanguage(l) ? hljs.highlight(text, { language: l }).value : esc(text)
        return `<div class="code"><span class="lang">${esc(LANG[l] ?? (l || 'Text'))}</span><pre><code class="hljs">${html}</code></pre></div>\n`
      },
    },
  })
  let html = r.parse(body)
  html = html.replace(/<td>((?:FR|NFR|TC|US)-\d+)<\/td>/g, '<td class="id">$1</td>')
  html = html.replace(/<table>(\s*<thead>\s*<tr>\s*<th[^>]*>)(UC-\d+)/g, '<table class="uc">$1<span class="ucid">$2</span>')
  return { html, toc }
}

function tocHtml(toc, pages) {
  const rows = [{ level: 2, num: '', title: 'Submission at a glance', id: 'glance', i: 'glance' }, ...toc]
  return rows
    .map((e) => `<a class="t${e.level}" href="#${e.id}"><span class="tn">${esc(e.num.replace(/^Appendix /, ''))}</span><span class="tt">${esc(e.title)}</span><span class="dots"></span><span class="tp">${pages?.[e.i] ?? '00'}</span></a>`)
    .join('')
}

// ---------------------------------------------------------------- page templates

const LOGO = `<svg viewBox="0 0 32 32" class="logo"><path d="M16 2.5 4.5 6.8v8.4c0 7.1 4.9 12.4 11.5 14.3V2.5Z" fill="#ff5d5d"/><path d="M16 2.5 27.5 6.8v8.4c0 7.1-4.9 12.4-11.5 14.3V2.5Z" fill="#4d8dff"/><circle cx="16" cy="13.4" r="3" fill="#090b16"/><path d="M14.5 15.2h3l1 6.3h-5z" fill="#090b16"/></svg>`

function cover() {
  const members = (cfg.members ?? []).map((m, i) => `<tr><td>${ph(`Member ${i + 1} name`, m.name, 'phd')}</td><td class="mono">${ph('Reg. no.', m.regNo, 'phd')}</td><td class="role">${esc(m.role)}</td></tr>`).join('')
  return `<section class="cover">
  <div class="c-top"><div class="brand">${LOGO}<span>CipherHall</span></div><div class="c-code">CS-301L</div></div>
  <div class="c-mid">
    <div class="c-eyebrow">Final project report · Full Stack Web Development Lab</div>
    <h1>CipherHall</h1>
    <p class="c-sub">A gamified cybersecurity e-learning platform with an explainable AI course recommender and a lesson-grounded AI tutor</p>
    <div class="c-split"><span></span><span></span></div>
    <p class="c-tag"><span class="atk">Think like an attacker.</span> <span class="def">Defend like an engineer.</span></p>
  </div>
  <div class="c-info">
    <div><span>Group</span><b>${ph('Group number', cfg.groupNumber, 'phd')}</b></div>
    <div><span>Instructor</span><b>${ph('Instructor name', cfg.instructor, 'phd')}</b></div>
    <div><span>Semester</span><b>${ph('Semester', cfg.semester, 'phd')}</b></div>
    <div><span>Submitted</span><b>${esc(cfg.submissionDate)}</b></div>
  </div>
  <table class="c-members"><thead><tr><th>Team member</th><th>Registration number</th><th>Role</th></tr></thead><tbody>${members}</tbody></table>
  <div class="c-foot"><span>Department of Computer Science</span><span>Faculty of Computing &amp; Artificial Intelligence</span><span>Air University, Islamabad</span></div>
</section>`
}

function glance(deliverables) {
  const kpis = [
    ['48', 'REST endpoints', '10 public · 13 signed-in · 25 role-restricted'],
    ['22', 'tables in BCNF', 'Row Level Security on every table'],
    ['60', 'courses migrated', '1,915 lessons · 5,380 quiz questions'],
    ['3', 'role interfaces', 'Student · Instructor · Admin'],
    ['59/59', 'unit tests pass', 'plus 13 end-to-end tests in CI'],
    ['45/45', 'functional tests pass', '63-request Postman suite'],
    ['64%', 'hit rate at k = 5', 'vs 18% for a popularity baseline'],
    ['< 20 ms', 'median API latency', 'every endpoint except the evaluation'],
  ]
  return `<section class="glance"><header class="opener plain" id="glance"><div class="eyebrow">Overview</div><h2>Submission at a glance</h2><div class="split"></div></header>
  <div class="kpis">${kpis.map(([v, l, d], i) => `<div class="kpi ${i % 2 ? 'b' : 'r'}"><div class="v">${v}</div><div class="l">${l}</div><div class="d">${d}</div></div>`).join('')}</div>
  <h3>Deliverables</h3>${md.parse(deliverables)}
  <div class="stack"><div><span>Frontend</span>React 19 · Vite 8 · Tailwind CSS 4 · Framer Motion · React Router 7 · Recharts</div><div><span>Backend</span>NestJS 12 · Node.js 24 · class-validator · JWT · bcrypt · Swagger</div><div><span>Data and AI</span>PostgreSQL (Supabase) · TF-IDF recommender · Claude tutor with retrieval fallback</div><div><span>Delivery</span>GitHub Actions · Render (API) · Vercel (web) · Postman / Newman</div></div>
</section>`
}

let lastToc = []
function page(pass, pages) {
  const { body, deliverables } = prepare()
  const { html, toc } = renderBody(body, pass)
  lastToc = toc
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CipherHall: project report (CS-301L)</title>
<link rel="stylesheet" href="node_modules/katex/dist/katex.min.css"><link rel="stylesheet" href="report.css"></head><body>
${cover()}
<section class="toc"><header class="opener plain"><div class="eyebrow">Report</div><h2>Contents</h2><div class="split"></div></header><nav>${tocHtml(toc, pages)}</nav></section>
${glance(deliverables)}
<main>${html}</main>
</body></html>`
}

// ---------------------------------------------------------------- PDF

function findPages(pdf, toc) {
  // Chrome writes one bookmark per heading, in document order: match them to the contents entries by title.
  const py = 'import sys,json,pymupdf\nprint(json.dumps(pymupdf.open(sys.argv[1]).get_toc()))'
  let marks
  try {
    marks = JSON.parse(execFileSync('python', ['-c', py, pdf], { encoding: 'utf8' }))
  } catch {
    console.warn('Could not read bookmarks (needs Python with PyMuPDF): the contents page will show no numbers.')
    return null
  }
  const norm = (s) => s.toLowerCase().replace(/^(\d+(\.\d+)?|appendix [a-h]\.?)/, '').replace(/[^a-z]/g, '')
  const pages = {}
  let k = 0
  const glance = marks.find(([, t]) => norm(t) === norm('Submission at a glance'))
  if (glance) pages.glance = glance[2]
  for (const e of toc) {
    const want = norm(e.title)
    while (k < marks.length && norm(marks[k][1]) !== want) k++
    if (k === marks.length) throw new Error(`No bookmark found for heading "${e.title}"`)
    pages[e.i] = marks[k++][2]
  }
  return pages
}

const executablePath = BROWSERS.find((p) => fs.existsSync(p))
if (!executablePath) throw new Error('No Chrome or Edge found: set CHROME_PATH')
const browser = await puppeteer.launch({ executablePath, headless: true })
async function render(html, out) {
  const file = path.join(here, 'report.html')
  fs.writeFileSync(file, html)
  const tab = await browser.newPage()
  await tab.goto(pathToFileURL(file).href, { waitUntil: 'networkidle0' })
  await tab.evaluate(() => document.fonts.ready)
  await tab.pdf({ path: out, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true })
  await tab.close()
}

const pass1 = path.join(here, '.pass1.pdf')
await render(page(1), pass1)
const pages = findPages(pass1, lastToc)
await render(page(2, pages), OUT)
await browser.close()
fs.rmSync(pass1, { force: true })
console.log(`Wrote ${OUT}`)
