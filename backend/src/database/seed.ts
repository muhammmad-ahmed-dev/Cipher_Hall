/**
 * Seeds CipherHall with:
 *  - 12 categories, 10 achievements
 *  - demo accounts (admin, 5 instructors, 1 demo student + 32 synthetic students)
 *  - the 60 courses migrated from CipherHall v1 (lessons, sections, quizzes)
 *  - ~60 days of synthetic learning activity so dashboards, analytics and the
 *    AI recommender have realistic data. A fixed random seed makes it repeatable.
 *
 * Usage: npm run db:seed        (run npm run db:schema first)
 * Demo logins are listed in docs/SETUP.md.
 */
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { cleanHtml } from '../common/html.js';
import { connect, databaseDir } from './db-client.js';

// ---------- types of the migrated JSON ----------
interface LegacyQuestion { prompt: string; explanation: string; options: string[]; correctIndex: number }
interface LegacyLesson {
  title: string;
  durationMinutes: number;
  objectives: string[];
  overview: string;
  sections: { title: string; body: string; imageUrl: string | null }[];
  codeExamples: { title: string; language: string; code: string }[];
  quiz: { passingScore: number; questions: LegacyQuestion[] } | null;
}
interface LegacyCourse {
  slug: string;
  title: string;
  description: string;
  category: string;
  level: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  legacyInstructor: string | null;
  lessons: LegacyLesson[];
}

// ---------- deterministic randomness ----------
let seed = 20261210;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const daysAgo = (d: number, jitterHours = 12) =>
  new Date(Date.now() - d * 86_400_000 - randInt(0, jitterHours) * 3_600_000);

// ---------- bulk insert helper (chunked multi-row INSERT) ----------
async function insert(client: pg.Client, table: string, columns: string[], rows: unknown[][]) {
  if (!rows.length) return;
  const perChunk = Math.floor(60000 / columns.length);
  for (let i = 0; i < rows.length; i += perChunk) {
    const chunk = rows.slice(i, i + perChunk);
    const params: unknown[] = [];
    const values = chunk.map((row) => {
      const ph = row.map((v) => {
        params.push(v);
        return `$${params.length}`;
      });
      return `(${ph.join(',')})`;
    });
    await client.query(`INSERT INTO ${table} (${columns.join(',')}) VALUES ${values.join(',')}`, params);
  }
}

// ---------- reference data ----------
const CATEGORIES: [slug: string, name: string, icon: string, description: string][] = [
  ['foundations', 'Foundations', 'layers', 'Networking, operating systems and hardening basics every defender needs.'],
  ['offensive-security', 'Offensive Security', 'crosshair', 'Ethical hacking, penetration testing and adversary simulation.'],
  ['web-security', 'Web Security', 'globe', 'OWASP Top 10, injection, XSS and secure web architecture.'],
  ['cloud-security', 'Cloud Security', 'cloud', 'AWS, Azure, GCP and multi-cloud defence.'],
  ['cryptography', 'Cryptography', 'key-round', 'Encryption, PKI, TLS and post-quantum cryptography.'],
  ['digital-forensics', 'Digital Forensics', 'search', 'Disk, memory and network forensics investigations.'],
  ['malware-analysis', 'Malware Analysis', 'bug', 'Reverse engineering, sandboxing and rootkit research.'],
  ['threat-detection', 'Threat Detection & Response', 'radar', 'SIEM, threat hunting, detection engineering and incident response.'],
  ['mobile-security', 'Mobile Security', 'smartphone', 'Android and iOS application security testing.'],
  ['secure-development', 'Secure Development', 'code', 'DevSecOps, code review and secure software engineering.'],
  ['governance-architecture', 'Governance & Architecture', 'landmark', 'NIST, compliance frameworks and zero-trust architecture.'],
  ['ai-security', 'AI Security', 'brain', 'Machine-learning attacks, deepfake detection and AI for defence.'],
];

const ACHIEVEMENTS: [code: string, title: string, description: string, icon: string, xp: number][] = [
  ['FIRST_LESSON', 'First Steps', 'Complete your first lesson.', 'footprints', 10],
  ['FIRST_QUIZ', 'Quiz Taker', 'Pass your first quiz.', 'check-circle', 15],
  ['PERFECT_SCORE', 'Flawless', 'Score 100% on a quiz.', 'target', 25],
  ['COURSE_COMPLETE', 'Graduate', 'Complete a full course and earn a certificate.', 'graduation-cap', 50],
  ['THREE_COURSES', 'Polymath', 'Complete three courses.', 'library', 100],
  ['STREAK_3', 'On a Roll', 'Learn three days in a row.', 'flame', 15],
  ['STREAK_7', 'Unstoppable', 'Learn seven days in a row.', 'zap', 50],
  ['XP_500', 'Rising Star', 'Earn 500 XP.', 'star', 0],
  ['XP_2000', 'Elite Operator', 'Earn 2,000 XP.', 'crown', 0],
  ['CRITIC', 'Critic', 'Write your first course review.', 'message-square', 10],
];

/** Keyword vocabulary used to tag courses (tags feed search and the AI recommender). */
const TAG_VOCAB = [
  'nmap', 'metasploit', 'burp suite', 'wireshark', 'owasp', 'sql injection', 'xss', 'csrf', 'aws', 'azure', 'gcp',
  'iam', 'kubernetes', 'docker', 'encryption', 'hashing', 'pki', 'tls', 'certificates', 'malware', 'ransomware',
  'reverse engineering', 'ghidra', 'assembly', 'forensics', 'memory', 'volatility', 'incident response', 'siem',
  'splunk', 'threat hunting', 'mitre att&ck', 'sigma', 'yara', 'linux', 'windows', 'powershell', 'python', 'bash',
  'tcp/ip', 'dns', 'firewall', 'vpn', 'zero trust', 'compliance', 'nist', 'iso 27001', 'gdpr', 'risk', 'android',
  'ios', 'devsecops', 'ci/cd', 'code review', 'api security', 'phishing', 'osint', 'exploit', 'buffer overflow',
  'privilege escalation', 'active directory', 'red team', 'blue team', 'machine learning', 'deepfake', 'blockchain',
  'smart contracts', 'post-quantum', 'elliptic curve', 'wireless', 'social engineering', 'sandbox', 'rootkit',
];

function tagsFor(course: LegacyCourse): string[] {
  const head = `${course.title} ${course.description}`.toLowerCase();
  const body = course.lessons.map((l) => `${l.title} ${l.sections.map((s) => s.title).join(' ')}`).join(' ').toLowerCase();
  const scored = TAG_VOCAB.map((tag) => {
    const re = new RegExp(`\\b${tag.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`, 'g');
    return { tag, score: (head.match(re)?.length ?? 0) * 5 + (body.match(re)?.length ?? 0) };
  })
    .filter((t) => t.score >= 2)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, 6).map((t) => t.tag);
}

const INSTRUCTORS = [
  { key: 'reed', name: 'Dr. Evelyn Reed', email: 'instructor@cipherhall.dev', bio: 'Former red-team lead. Teaches offensive security and exploit development.' },
  { key: 'sharma', name: 'Dr. Anya Sharma', email: 'anya.sharma@cipherhall.dev', bio: 'Cloud and application security architect.' },
  { key: 'chen', name: 'Dr. Alex Chen', email: 'alex.chen@cipherhall.dev', bio: 'Cryptographer and forensic analyst.' },
  { key: 'tanaka', name: 'Dr. Kenji Tanaka', email: 'kenji.tanaka@cipherhall.dev', bio: 'Malware researcher and reverse engineer.' },
  { key: 'rossi', name: 'Dr. Sofia Rossi', email: 'sofia.rossi@cipherhall.dev', bio: 'SOC manager focused on detection engineering.' },
];

function instructorKey(legacy: string | null, i: number): string {
  const n = (legacy ?? '').toLowerCase();
  if (n.includes('reed')) return 'reed';
  if (n.includes('sharma')) return 'sharma';
  if (n.includes('chen') || n.includes('wei')) return 'chen';
  if (n.includes('tanaka')) return 'tanaka';
  return ['rossi', 'tanaka', 'rossi', 'sharma'][i % 4];
}

const FIRST = ['Ayesha', 'Hamza', 'Zainab', 'Bilal', 'Fatima', 'Usman', 'Maryam', 'Ali', 'Sara', 'Omar', 'Hira', 'Daniyal', 'Noor', 'Ahmed', 'Iqra', 'Saad', 'Laiba', 'Taha', 'Mahnoor', 'Hassan', 'Emma', 'Liam', 'Sofia', 'Noah', 'Mia', 'Lucas', 'Aisha', 'Yusuf', 'Leah', 'Ethan', 'Amna', 'Rayan'];
const LAST = ['Khan', 'Malik', 'Raza', 'Siddiqui', 'Qureshi', 'Iqbal', 'Hussain', 'Shah', 'Butt', 'Chaudhry', 'Mirza', 'Sheikh'];

const REVIEW_TEXT: Record<number, string[]> = {
  5: ['Excellent course, the labs and quizzes were spot on.', 'Best explanation of this topic I have found.', 'Clear, practical and well structured.'],
  4: ['Very good content, a few sections could use more examples.', 'Solid course, quizzes really test understanding.', 'Great overview, would love more hands-on parts.'],
  3: ['Decent introduction but quite dense in places.', 'Good material, pacing felt uneven.'],
  2: ['Too theoretical for me.', 'Expected more practical examples.'],
};

async function main() {
  const courses: LegacyCourse[] = JSON.parse(readFileSync(join(databaseDir(), 'seed-data', 'courses.json'), 'utf8'));
  const client = await connect();
  const t0 = Date.now();

  try {
    await client.query('BEGIN');
    const { rows: existing } = await client.query<{ n: string }>('SELECT count(*) AS n FROM users');
    if (Number(existing[0].n) > 0) throw new Error('Database is not empty. Run `npm run db:schema` first to reset it.');

    // ---- categories & achievements ----
    await insert(client, 'categories', ['slug', 'name', 'icon', 'description'], CATEGORIES.map(([s, n, i, d]) => [s, n, i, d]));
    const catRows = (await client.query<{ id: number; slug: string }>('SELECT id, slug FROM categories')).rows;
    const catId = new Map(catRows.map((r) => [r.slug, r.id]));
    await insert(client, 'achievements', ['code', 'title', 'description', 'icon', 'xp_reward'], ACHIEVEMENTS.map((a) => [...a]));
    const achRows = (await client.query<{ id: number; code: string; xp_reward: number }>('SELECT id, code, xp_reward FROM achievements')).rows;
    const achId = new Map(achRows.map((r) => [r.code, r.id]));

    // ---- users ----
    const [adminHash, instructorHash, studentHash] = await Promise.all([
      bcrypt.hash('Admin@12345', 10),
      bcrypt.hash('Instructor@123', 10),
      bcrypt.hash('Student@123', 10),
    ]);
    const adminId = randomUUID();
    const userRows: unknown[][] = [
      [adminId, 'Platform Admin', 'admin@cipherhall.dev', adminHash, 'ADMIN', 'Keeps CipherHall running.', daysAgo(90)],
    ];
    const instructorId = new Map<string, string>();
    for (const ins of INSTRUCTORS) {
      const id = randomUUID();
      instructorId.set(ins.key, id);
      userRows.push([id, ins.name, ins.email, instructorHash, 'INSTRUCTOR', ins.bio, daysAgo(85)]);
    }

    interface Student { id: string; interests: string[]; skill: Map<string, number>; demo?: boolean }
    const students: Student[] = [];
    const demoStudent: Student = {
      id: randomUUID(),
      interests: ['offensive-security', 'web-security'],
      // The demo student struggles with cryptography, so the recommender has a weak area to explain.
      skill: new Map([['offensive-security', 0.85], ['web-security', 0.8], ['cryptography', 0.45], ['foundations', 0.9]]),
      demo: true,
    };
    students.push(demoStudent);
    userRows.push([demoStudent.id, 'Demo Student', 'student@cipherhall.dev', studentHash, 'STUDENT', 'Aspiring penetration tester.', daysAgo(60)]);

    for (let i = 0; i < 32; i++) {
      const first = FIRST[i % FIRST.length];
      const last = pick(LAST);
      const interests = [pick(CATEGORIES)[0]];
      if (rand() < 0.6) interests.push(pick(CATEGORIES)[0]);
      const skill = new Map(CATEGORIES.map(([slug]) => [slug, clamp(0.45 + rand() * 0.5 + (interests.includes(slug) ? 0.1 : 0), 0.3, 0.98)]));
      const s: Student = { id: randomUUID(), interests, skill };
      students.push(s);
      userRows.push([s.id, `${first} ${last}`, `${first}.${last}${i}@students.cipherhall.dev`.toLowerCase(), studentHash, 'STUDENT', null, daysAgo(randInt(20, 80))]);
    }
    await insert(client, 'users', ['id', 'full_name', 'email', 'password_hash', 'role', 'bio', 'created_at'], userRows);

    // ---- courses, tags, lessons, sections, quizzes ----
    const tagId = new Map<string, number>();
    const tagNames = [...new Set(courses.flatMap((c) => tagsFor(c)))];
    await insert(client, 'tags', ['name'], tagNames.map((t) => [t]));
    for (const r of (await client.query<{ id: number; name: string }>('SELECT id, name FROM tags')).rows) tagId.set(r.name, r.id);

    interface SeededCourse { id: string; slug: string; category: string; level: string; lessons: { id: string; quiz: { id: string; passing: number } | null }[] }
    const seeded: SeededCourse[] = [];
    const courseRows: unknown[][] = [];
    const courseTagRows: unknown[][] = [];
    const lessonRows: unknown[][] = [];
    const objectiveRows: unknown[][] = [];
    const sectionRows: unknown[][] = [];
    const quizRows: unknown[][] = [];
    const questionRows: unknown[][] = [];
    const optionRows: unknown[][] = [];

    courses.forEach((c, ci) => {
      const id = randomUUID();
      const insKey = instructorKey(c.legacyInstructor, ci);
      // Two of Dr. Reed's courses wait in the admin approval queue to demo the workflow.
      const pending = insKey === 'reed' && (c.slug === 'blockchain-security' || c.slug === 'deepfake-detection-course');
      const status = pending ? 'PENDING_REVIEW' : 'PUBLISHED';
      const thumb = c.lessons.flatMap((l) => l.sections).map((s) => repairImageUrl(s.imageUrl)).find(Boolean) ?? null;
      const created = daysAgo(randInt(70, 88));
      courseRows.push([id, c.slug, c.title, c.description, catId.get(c.category), instructorId.get(insKey), c.level, status, thumb, status === 'PUBLISHED' ? created : null, created]);
      for (const t of tagsFor(c)) courseTagRows.push([id, tagId.get(t)]);

      const sc: SeededCourse = { id, slug: c.slug, category: c.category, level: c.level, lessons: [] };
      c.lessons.forEach((l, li) => {
        const lessonId = randomUUID();
        lessonRows.push([lessonId, id, li + 1, l.title.slice(0, 200), l.overview, clamp(l.durationMinutes, 1, 600)]);
        l.objectives.forEach((o, oi) => objectiveRows.push([lessonId, oi + 1, o.slice(0, 400)]));
        let pos = 1;
        for (const s of l.sections) sectionRows.push([lessonId, pos++, 'TEXT', (s.title || 'Section').slice(0, 200), cleanHtml(s.body), repairImageUrl(s.imageUrl), null]);
        for (const ex of l.codeExamples) sectionRows.push([lessonId, pos++, 'CODE', ex.title.slice(0, 200), ex.code, null, ex.language.slice(0, 30) || 'text']);
        let quiz: SeededCourse['lessons'][number]['quiz'] = null;
        if (l.quiz?.questions.length) {
          const quizId = randomUUID();
          const passing = clamp(l.quiz.passingScore, 1, 100);
          quiz = { id: quizId, passing };
          quizRows.push([quizId, lessonId, passing]);
          l.quiz.questions.forEach((q, qi) => {
            const qid = randomUUID();
            questionRows.push([qid, quizId, qi + 1, q.prompt, q.explanation]);
            q.options.forEach((opt, oi) => optionRows.push([qid, oi + 1, opt, oi === q.correctIndex]));
          });
        }
        sc.lessons.push({ id: lessonId, quiz });
      });
      if (status === 'PUBLISHED') seeded.push(sc);
    });

    await insert(client, 'courses', ['id', 'slug', 'title', 'description', 'category_id', 'instructor_id', 'level', 'status', 'thumbnail_url', 'published_at', 'created_at'], courseRows);
    await insert(client, 'course_tags', ['course_id', 'tag_id'], courseTagRows);
    await insert(client, 'lessons', ['id', 'course_id', 'position', 'title', 'overview', 'duration_minutes'], lessonRows);
    await insert(client, 'lesson_objectives', ['lesson_id', 'position', 'text'], objectiveRows);
    await insert(client, 'lesson_sections', ['lesson_id', 'position', 'kind', 'title', 'body', 'image_url', 'code_language'], sectionRows);
    await insert(client, 'quizzes', ['id', 'lesson_id', 'passing_score'], quizRows);
    await insert(client, 'questions', ['id', 'quiz_id', 'position', 'prompt', 'explanation'], questionRows);
    await insert(client, 'question_options', ['question_id', 'position', 'label', 'is_correct'], optionRows);

    // ---- synthetic learning activity ----
    const enrollRows: unknown[][] = [];
    const progressRows: unknown[][] = [];
    const attemptRows: unknown[][] = [];
    const reviewRows: unknown[][] = [];
    const certRows: unknown[][] = [];
    const xpRows: unknown[][] = [];
    const uaRows: unknown[][] = [];
    const notifRows: unknown[][] = [];
    const userXp = new Map<string, number>();
    const levelRank = { BEGINNER: 0, INTERMEDIATE: 1, ADVANCED: 2 } as Record<string, number>;

    const demoPicks = ['ethical-hacking-fundamentals', 'web-application-security', 'cryptography-essentials', 'sql-injection-attacks', 'computer-networking-basics'];

    for (const s of students) {
      let chosen: SeededCourse[];
      if (s.demo) {
        chosen = demoPicks.map((slug) => seeded.find((c) => c.slug === slug)).filter((c): c is SeededCourse => !!c);
      } else {
        const pool = [...seeded].sort((a, b) => {
          const score = (c: SeededCourse) => (s.interests.includes(c.category) ? 3 : 0) - levelRank[c.level] * 0.6 + rand() * 2.2;
          return score(b) - score(a);
        });
        chosen = pool.slice(0, randInt(3, 7));
      }

      let xp = 0;
      let lessonsDone = 0;
      let quizzesPassed = 0;
      let perfect = false;
      let completedCourses = 0;
      let reviewed = false;

      chosen.forEach((c, idx) => {
        const enrolledDaysAgo = s.demo ? 40 - idx * 7 : randInt(5, 58);
        const enrolledAt = daysAgo(enrolledDaysAgo);
        // Demo student: course 0 & 4 complete, 1 & 2 partial, 3 just started
        const fraction = s.demo ? [1, 0.55, 0.4, 0.1, 1][idx] ?? 0.3 : rand() < 0.35 ? 1 : rand() * 0.9;
        // Demo course #3 stops one lesson short, so a certificate can be earned live in the demo.
        const done = s.demo && idx === 3 ? c.lessons.length - 1 : Math.max(s.demo ? 1 : 0, Math.round(c.lessons.length * fraction));
        const skill = s.skill.get(c.category) ?? 0.65;

        for (let li = 0; li < done; li++) {
          const lesson = c.lessons[li];
          const at = new Date(enrolledAt.getTime() + (li + 1) * ((Date.now() - enrolledAt.getTime()) / (done + 1)));
          progressRows.push([s.id, lesson.id, at]);
          xp += 10;
          lessonsDone++;
          if (lesson.quiz && rand() < 0.85) {
            const score = clamp(Math.round((skill + (rand() - 0.5) * 0.35) * 100), 20, 100);
            const passed = score >= lesson.quiz.passing;
            attemptRows.push([randomUUID(), s.id, lesson.quiz.id, score, passed, at]);
            if (passed) {
              xp += 25 + (score === 100 ? 10 : 0);
              quizzesPassed++;
              if (score === 100) perfect = true;
            }
          }
        }
        const complete = done >= c.lessons.length;
        // A course is completed when its last lesson is (same spacing as the progress rows above).
        const completedAt = complete ? new Date(enrolledAt.getTime() + done * ((Date.now() - enrolledAt.getTime()) / (done + 1))) : null;
        enrollRows.push([s.id, c.id, enrolledAt, completedAt]);
        if (complete) {
          completedCourses++;
          xp += 100;
          const code = `CH-${randomUUID().slice(0, 4).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;
          certRows.push([s.id, c.id, code, completedAt]);
          if (s.demo) notifRows.push([s.id, 'CERTIFICATE', 'Certificate earned', `You completed a course and earned certificate ${code}.`, '/certificates', false, completedAt]);
        }
        if ((complete || fraction > 0.5) && rand() < 0.75) {
          const base = s.interests.includes(c.category) ? 4.3 : 3.6;
          const rating = clamp(Math.round(base + (rand() - 0.5) * 2), 2, 5);
          reviewRows.push([s.id, c.id, rating, pick(REVIEW_TEXT[rating]), new Date((completedAt ?? new Date()).getTime() - 3_600_000)]);
          reviewed = true;
        }
      });

      const earned: string[] = [];
      if (lessonsDone) earned.push('FIRST_LESSON');
      if (quizzesPassed) earned.push('FIRST_QUIZ');
      if (perfect) earned.push('PERFECT_SCORE');
      if (completedCourses >= 1) earned.push('COURSE_COMPLETE');
      if (completedCourses >= 3) earned.push('THREE_COURSES');
      if (reviewed) earned.push('CRITIC');
      const streak = s.demo ? 5 : randInt(0, 9);
      if (streak >= 3) earned.push('STREAK_3');
      if (streak >= 7) earned.push('STREAK_7');
      for (const code of earned) xp += achRows.find((a) => a.code === code)!.xp_reward;
      if (xp >= 500) earned.push('XP_500');
      if (xp >= 2000) earned.push('XP_2000');
      for (const code of earned) uaRows.push([s.id, achId.get(code), daysAgo(randInt(1, 30))]);

      xpRows.push([s.id, xp, 'Seeded learning history', daysAgo(1)]);
      userXp.set(s.id, xp);
      await client.query(
        'UPDATE users SET xp = $2, current_streak = $3, longest_streak = $4, last_active_date = $5 WHERE id = $1',
        [s.id, xp, streak, Math.max(streak, randInt(streak, streak + 6)), streak > 0 ? new Date() : daysAgo(randInt(2, 10))],
      );
    }

    await insert(client, 'enrollments', ['user_id', 'course_id', 'enrolled_at', 'completed_at'], enrollRows);
    await insert(client, 'lesson_progress', ['user_id', 'lesson_id', 'completed_at'], progressRows);
    await insert(client, 'quiz_attempts', ['id', 'user_id', 'quiz_id', 'score', 'passed', 'created_at'], attemptRows);
    await insert(client, 'reviews', ['user_id', 'course_id', 'rating', 'comment', 'created_at'], reviewRows);
    await insert(client, 'certificates', ['user_id', 'course_id', 'verification_code', 'issued_at'], certRows);
    await insert(client, 'xp_events', ['user_id', 'amount', 'reason', 'created_at'], xpRows);
    await insert(client, 'user_achievements', ['user_id', 'achievement_id', 'earned_at'], uaRows);

    // ---- a few notifications so every role sees the feature ----
    notifRows.push([demoStudent.id, 'WELCOME', 'Welcome to CipherHall', 'Your AI recommendations are ready on the dashboard.', '/dashboard', false, daysAgo(0, 2)]);
    notifRows.push([adminId, 'COURSE_SUBMITTED', 'Courses awaiting review', 'Dr. Evelyn Reed submitted 2 courses for approval.', '/admin?tab=reviews', false, daysAgo(0, 3)]);
    notifRows.push([instructorId.get('reed'), 'ENROLLMENT', 'New students enrolled', 'Your courses gained new learners this week.', '/studio', false, daysAgo(1)]);
    await insert(client, 'notifications', ['user_id', 'type', 'title', 'message', 'link', 'is_read', 'created_at'], notifRows);

    await client.query('COMMIT');
    console.log(
      `Seed complete in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${userRows.length} users, ${courseRows.length} courses, ` +
        `${lessonRows.length} lessons, ${questionRows.length} questions, ${enrollRows.length} enrollments, ` +
        `${attemptRows.length} quiz attempts, ${reviewRows.length} reviews, ${certRows.length} certificates.`,
    );
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }
}

await main();

/**
 * The legacy pages contain a few mistyped image URLs ("https.unsplash.com/...", "https'://...").
 * Repair the recognisable ones and drop anything that still is not a valid https URL.
 */
export function repairImageUrl(raw: string | null): string | null {
  if (!raw) return null;
  let url = raw.trim().replace(/^https?[^a-z0-9]*:?\/\/+/i, 'https://');
  url = url.replace(/^https\.(images\.)?unsplash\.com\//i, 'https://images.unsplash.com/');
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}
