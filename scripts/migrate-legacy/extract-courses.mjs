/**
 * Legacy content migration: CipherHall v1 (static HTML) -> CipherHall v2 seed JSON.
 *
 * The old site kept every course as a `const COURSE_DATA = {...}` object inside a
 * <script> tag of a 200-600 KB HTML page. This script parses those scripts with
 * acorn and converts ONLY literal syntax (objects, arrays, strings, numbers,
 * booleans) to JSON. Nothing from the old pages is ever executed.
 *
 * Usage:
 *   node extract-courses.mjs <old-courses-dir> <output.json>
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import * as acorn from 'acorn';

const [, , inputDir, outputFile] = process.argv;
if (!inputDir || !outputFile) {
  console.error('Usage: node extract-courses.mjs <old-courses-dir> <output.json>');
  process.exit(1);
}

/** Map legacy slugs to the new normalized category list. */
const CATEGORY_RULES = [
  ['ai-security', /(ai-for|machine-learning|deepfake)/],
  ['cloud-security', /(aws|azure|gcp|cloud|multi-cloud)/],
  ['cryptography', /(crypt|pki|ssl-tls|elliptic|quantum|blockchain)/],
  ['digital-forensics', /(forensic)/],
  ['malware-analysis', /(malware|reverse-engineering|rootkit|sandboxing)/],
  ['mobile-security', /(android|ios|mobile)/],
  ['web-security', /(web-application|owasp|sql-injection|xss)/],
  ['threat-detection', /(threat-hunting|detection-engineering|siem|incident-response|crisis)/],
  ['offensive-security', /(ethical-hacking|penetration|exploit|adversary|attack-simulation|bypass|living-off|wireless|osint)/],
  ['secure-development', /(devsecops|secure-software|code-review|application-hardening)/],
  ['governance-architecture', /(nist|compliance|zero-trust|security-architecture)/],
  ['foundations', /(networking|tcp-ip|linux|windows-linux|system-hardening|firewall)/],
];

function categoryFor(slug) {
  for (const [cat, re] of CATEGORY_RULES) if (re.test(slug)) return cat;
  return 'foundations';
}

/** Convert an acorn AST node to a plain JS value, refusing anything that is not a literal. */
function literal(node) {
  switch (node.type) {
    case 'ObjectExpression': {
      const out = {};
      for (const p of node.properties) {
        if (p.type !== 'Property' || p.computed) continue;
        const key = p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
        const v = literal(p.value);
        if (v !== undefined) out[key] = v;
      }
      return out;
    }
    case 'ArrayExpression':
      return node.elements.map((e) => (e ? literal(e) : null)).filter((v) => v !== undefined);
    case 'Literal':
      return node.value;
    case 'TemplateLiteral':
      // Only accept template strings with no ${} expressions
      return node.expressions.length === 0 ? node.quasis.map((q) => q.value.cooked).join('') : undefined;
    case 'UnaryExpression':
      if (node.operator === '-' && node.argument.type === 'Literal') return -node.argument.value;
      return undefined;
    case 'BinaryExpression': {
      // Old pages sometimes split long strings with "a" + "b"
      if (node.operator !== '+') return undefined;
      const l = literal(node.left);
      const r = literal(node.right);
      return typeof l === 'string' && typeof r === 'string' ? l + r : undefined;
    }
    default:
      return undefined; // functions, identifiers, calls... are ignored on purpose
  }
}

function findCourseObject(ast) {
  let found = null;
  (function walk(n) {
    if (!n || typeof n !== 'object' || found) return;
    if (n.type === 'VariableDeclarator' && n.id?.name === 'COURSE_DATA' && n.init?.type === 'ObjectExpression') {
      found = n.init;
      return;
    }
    for (const k of Object.keys(n)) {
      const v = n[k];
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v.type === 'string') walk(v);
    }
  })(ast);
  return found;
}

const minutes = (d) => {
  const m = /(\d+)\s*(min|hour|hr)/i.exec(String(d ?? ''));
  if (!m) return 30;
  return /h/i.test(m[2]) ? Number(m[1]) * 60 : Number(m[1]);
};

const LEVELS = { beginner: 'BEGINNER', intermediate: 'INTERMEDIATE', advanced: 'ADVANCED', expert: 'ADVANCED' };

const files = readdirSync(inputDir).filter((f) => f.endsWith('.html') && !/ - Copy/.test(f) && f !== 'comingsoon.html');
const courses = [];
const failures = [];

for (const file of files) {
  const html = readFileSync(join(inputDir, file), 'utf8');
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  let data = null;
  for (const code of scripts) {
    if (!code.includes('COURSE_DATA')) continue;
    try {
      const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true });
      const obj = findCourseObject(ast);
      if (obj) data = literal(obj);
    } catch (e) {
      failures.push(`${file}: ${e.message}`);
    }
    if (data) break;
  }
  if (!data?.lessons?.length) {
    failures.push(`${file}: no COURSE_DATA with lessons`);
    continue;
  }

  const slug = basename(file, '.html');
  const lessons = data.lessons.map((l, i) => ({
    title: String(l.title ?? `Lesson ${i + 1}`).trim(),
    durationMinutes: minutes(l.duration),
    objectives: (l.objectives ?? []).map(String),
    overview: String(l.content?.overview ?? ''),
    sections: (l.content?.sections ?? []).map((s) => ({
      title: String(s.title ?? '').trim(),
      body: String(s.content ?? ''),
      imageUrl: typeof s.image === 'string' ? s.image : null,
    })),
    codeExamples: (l.content?.codeExamples ?? l.content?.code ?? [])
      .filter((c) => c && typeof c === 'object')
      .map((c) => ({ title: String(c.title ?? 'Example'), language: String(c.language ?? 'bash'), code: String(c.code ?? '') })),
    quiz: l.quiz?.questions?.length
      ? {
          passingScore: Number(l.quiz.passingScore ?? 70),
          questions: l.quiz.questions
            .filter((q) => Array.isArray(q.options) && Number.isInteger(q.correct))
            .map((q) => ({
              prompt: String(q.question).trim(),
              explanation: String(q.explanation ?? ''),
              options: q.options.map(String),
              correctIndex: q.correct,
            })),
        }
      : null,
  }));

  courses.push({
    slug,
    title: String(data.title ?? slug).trim(),
    description: String(data.description ?? '').trim(),
    category: categoryFor(slug),
    level: LEVELS[String(data.difficulty ?? '').toLowerCase()] ?? 'INTERMEDIATE',
    legacyInstructor: data.instructor ?? null,
    lessons,
  });
}

courses.sort((a, b) => a.title.localeCompare(b.title));
writeFileSync(outputFile, JSON.stringify(courses, null, 1));

const lessonCount = courses.reduce((n, c) => n + c.lessons.length, 0);
const questionCount = courses.reduce((n, c) => n + c.lessons.reduce((m, l) => m + (l.quiz?.questions.length ?? 0), 0), 0);
console.log(`Extracted ${courses.length} courses, ${lessonCount} lessons, ${questionCount} quiz questions -> ${outputFile}`);
if (failures.length) console.log('Skipped:\n  ' + failures.join('\n  '));
