import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../common/enums.js';
import { htmlToText } from '../common/html.js';
import { CourseAccessService } from '../courses/course-access.service.js';
import { askOpenRouter, openRouterModels } from './openrouter.js';
import { answerFromPassages, type Passage } from './engine/retrieval.js';

const HISTORY_TURNS = 10;

interface LessonContext {
  courseTitle: string;
  lessonTitle: string;
  overview: string;
  objectives: string[];
  passages: Passage[];
}

/**
 * AI Tutor. Answers a student's question about the lesson they are studying.
 *  - With ANTHROPIC_API_KEY: Claude answers, grounded in the full lesson text (system prompt).
 *  - With OPENROUTER_API_KEY: a free open model on OpenRouter answers from the same prompt.
 *  - Without a key, or if the API call fails: TF-IDF retrieval over the lesson's sections.
 * Every exchange is stored in tutor_messages (conversation history + evaluation data).
 */
@Injectable()
export class TutorService {
  private readonly logger = new Logger('AiTutor');
  private readonly client: Anthropic | null;
  private readonly model: string;
  private readonly openRouter: { apiKey: string; models: string[]; baseUrl?: string } | null;

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly access: CourseAccessService,
    config: ConfigService,
  ) {
    const apiKey = config.get<string>('ANTHROPIC_API_KEY');
    // Short timeout and one retry: a slow or unreachable API falls back to retrieval quickly.
    this.client = apiKey ? new Anthropic({ apiKey, timeout: 20_000, maxRetries: 1 }) : null;
    this.model = config.get<string>('AI_TUTOR_MODEL') || 'claude-opus-5-5';
    const routerKey = config.get<string>('OPENROUTER_API_KEY')?.trim();
    this.openRouter = routerKey
      ? { apiKey: routerKey, models: openRouterModels(config.get<string>('OPENROUTER_MODEL')), baseUrl: config.get<string>('OPENROUTER_BASE_URL') || undefined }
      : null;
    const enabled = this.client ? this.model : this.openRouter?.models.join(', ');
    this.logger.log(enabled ? `LLM tutor enabled (${enabled})` : 'No AI key: retrieval-only tutor');
  }

  async history(user: AuthUser, lessonId: string) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    await this.access.assertCanLearn(user, courseId);
    return this.db.query(
      `SELECT id, role, content, source, created_at AS "createdAt" FROM tutor_messages
        WHERE user_id = $1 AND lesson_id = $2 ORDER BY created_at LIMIT 100`,
      [user.id, lessonId],
    );
  }

  async ask(user: AuthUser, lessonId: string, question: string) {
    const courseId = await this.access.courseIdOfLesson(lessonId);
    await this.access.assertCanLearn(user, courseId);
    const ctx = await this.loadLesson(lessonId);

    let answer: string | null = null;
    let source: 'llm' | 'retrieval' = 'retrieval';
    let model = 'tf-idf-retrieval';
    let sources: string[] = [];
    const started = Date.now();

    if (this.client) {
      answer = await this.askClaude(user.id, lessonId, ctx, question);
      if (answer) model = this.model;
    }
    if (!answer && this.openRouter) {
      const reply = await this.askOpenRouter(user.id, lessonId, ctx, question);
      if (reply) {
        answer = reply.text;
        model = reply.model;
      }
    }
    if (answer) source = 'llm';
    if (!answer) {
      const r = answerFromPassages(ctx.passages, question, { overview: ctx.overview, objectives: ctx.objectives });
      answer = r.answer;
      sources = r.sources;
    }

    await this.db.query(
      `INSERT INTO tutor_messages (user_id, lesson_id, role, content, source)
       VALUES ($1, $2, 'user', $3, $5), ($1, $2, 'assistant', $4, $5)`,
      [user.id, lessonId, question, answer, source],
    );
    return { answer, source, sources, model, latencyMs: Date.now() - started };
  }

  /** Earlier turns the model wrote for this student and lesson, oldest first. */
  private async pastTurns(userId: string, lessonId: string): Promise<{ role: 'user' | 'assistant'; content: string }[]> {
    const past: { role: 'user' | 'assistant'; content: string }[] = await this.db.query(
      `SELECT role, content FROM (
         SELECT role, content, created_at FROM tutor_messages
          WHERE user_id = $1 AND lesson_id = $2 AND source = 'llm'
          ORDER BY created_at DESC LIMIT $3) t
       ORDER BY created_at`,
      [userId, lessonId, HISTORY_TURNS * 2],
    );
    while (past.length && past[0].role !== 'user') past.shift(); // conversation must start with the user
    return past;
  }

  private async askOpenRouter(userId: string, lessonId: string, ctx: LessonContext, question: string) {
    const past = await this.pastTurns(userId, lessonId);
    try {
      return await askOpenRouter({
        ...this.openRouter!,
        messages: [{ role: 'system', content: this.systemPrompt(ctx) }, ...past, { role: 'user', content: question }],
      });
    } catch (error) {
      this.logger.error(`${error instanceof Error ? error.message : String(error)}; using retrieval`);
      return null;
    }
  }

  private async askClaude(userId: string, lessonId: string, ctx: LessonContext, question: string): Promise<string | null> {
    const past = await this.pastTurns(userId, lessonId);

    const messages: Anthropic.Beta.BetaMessageParam[] = [...past.map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: question }];
    // Haiku has no server-side refusal fallback; the other current models do.
    const fallback = /haiku/.test(this.model) ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };

    try {
      const response = await this.client!.beta.messages.create({
        model: this.model,
        max_tokens: 4000,
        // The lesson text is identical across a student's questions, so it is cached.
        system: [{ type: 'text', text: this.systemPrompt(ctx), cache_control: { type: 'ephemeral' } }],
        output_config: { effort: 'low' }, // short tutoring answers: low effort is fast and cheap
        messages,
        ...fallback,
      });
      if (response.stop_reason === 'refusal') {
        this.logger.warn(`Tutor request declined (${response.stop_details?.category ?? 'unknown'}); using retrieval`);
        return null;
      }
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('\n')
        .trim();
      return text || null;
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) this.logger.error('ANTHROPIC_API_KEY was rejected; using retrieval');
      else if (error instanceof Anthropic.RateLimitError) this.logger.warn('Claude rate limit reached; using retrieval');
      else if (error instanceof Anthropic.APIError) this.logger.error(`Claude API error ${error.status}: ${error.message}`);
      else this.logger.error(`Tutor call failed: ${String(error)}`);
      return null;
    }
  }

  private systemPrompt(ctx: LessonContext): string {
    const body = ctx.passages.map((p) => `## ${p.title}\n${p.text}`).join('\n\n');
    return [
      `You are the AI tutor inside CipherHall, a cybersecurity e-learning platform.`,
      `The student is studying the lesson "${ctx.lessonTitle}" from the course "${ctx.courseTitle}".`,
      `Answer their questions using the lesson material below as your main source. You may add widely known background`,
      `when it helps understanding, but say so when something goes beyond the lesson.`,
      `Teach for defensive and educational purposes: explain concepts, how attacks work at a conceptual level, and how to detect`,
      `and prevent them. If asked for something outside this lesson's topic, briefly redirect to the lesson.`,
      `Answer only the student's latest message. Earlier turns are background: do not repeat an earlier answer unless asked to.`,
      `If the message is only a greeting or thanks, reply in one short, friendly sentence and ask what they want to know; do not summarise the lesson.`,
      `Reply in the language the student writes in, including Roman Urdu.`,
      `Keep answers under 200 words unless the student asks for more depth. Use short paragraphs or bullet points and`,
      `Markdown code blocks for commands or code. End with one short follow-up question that checks understanding.`,
      ``,
      `# Lesson: ${ctx.lessonTitle}`,
      ctx.overview ? `Overview: ${ctx.overview}` : '',
      ctx.objectives.length ? `Objectives:\n${ctx.objectives.map((o) => `- ${o}`).join('\n')}` : '',
      ``,
      body,
    ]
      .filter((line) => line !== '')
      .join('\n');
  }

  private async loadLesson(lessonId: string): Promise<LessonContext> {
    const [lesson] = await this.db.query(
      `SELECT l.title, l.overview, c.title AS course_title FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = $1`,
      [lessonId],
    );
    const objectives: { text: string }[] = await this.db.query('SELECT text FROM lesson_objectives WHERE lesson_id = $1 ORDER BY position', [lessonId]);
    const sections: { title: string; body: string; kind: string; code_language: string | null }[] = await this.db.query(
      'SELECT title, body, kind, code_language FROM lesson_sections WHERE lesson_id = $1 ORDER BY position',
      [lessonId],
    );
    const passages: Passage[] = [
      ...(lesson.overview ? [{ title: 'Overview', text: htmlToText(lesson.overview) }] : []),
      ...sections.map((s) => ({
        title: s.title,
        text: s.kind === 'CODE' ? `Code example (${s.code_language}):\n${s.body}` : htmlToText(s.body),
      })),
    ];
    return {
      courseTitle: lesson.course_title,
      lessonTitle: lesson.title,
      overview: htmlToText(lesson.overview ?? ''),
      objectives: objectives.map((o) => o.text),
      passages,
    };
  }
}
