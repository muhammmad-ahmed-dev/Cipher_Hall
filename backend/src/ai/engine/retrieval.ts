import { cosine, TfIdfIndex, tokenize } from './tfidf.js';

export interface Passage {
  title: string;
  text: string; // plain text
}

export interface RetrievalAnswer {
  answer: string;
  sources: string[];
  confidence: number;
}

/** What the lesson says about itself, used to answer "what is this lesson about?". */
export interface LessonSummary {
  overview: string;
  objectives: string[];
}

// Questions about the lesson as a whole rather than one topic in it.
const SUMMARY_INTENT =
  /\b(summar\w*|overview|recap|tl;?dr|gist|main (idea|point|topic|takeaway)s?|key (idea|point|takeaway)s?|objectives?|what (is|was) (this|the) (lesson|section|chapter|module) about|what (will|do|should|did) i learn|explain (this|the) lesson)\b/i;

/**
 * Offline tutor (no LLM): ranks the lesson's passages by TF-IDF cosine similarity to the
 * question, then picks the most relevant sentences from the best passages (extractive QA).
 * A request for a summary is answered from the lesson's overview and objectives instead.
 */
export function answerFromPassages(passages: Passage[], question: string, summary?: LessonSummary): RetrievalAnswer {
  if (summary && SUMMARY_INTENT.test(question)) {
    const sentences = summary.overview.match(/[^.!?]+[.!?]+/g) ?? [summary.overview];
    const overview = sentences.slice(0, 3).join(' ').trim();
    const objectives = summary.objectives.length
      ? `By the end of it you should be able to:\n${summary.objectives.map((o) => `- ${o}`).join('\n')}`
      : '';
    const parts = [overview, objectives].filter(Boolean);
    if (parts.length) return { answer: `In short, this lesson covers:\n\n${parts.join('\n\n')}`, sources: ['Overview'], confidence: 1 };
  }

  const usable = passages.filter((p) => p.text.trim().length > 0);
  if (!usable.length) return { answer: 'This lesson has no text content to search yet.', sources: [], confidence: 0 };

  const index = new TfIdfIndex(usable.map((p, i) => ({ id: String(i), text: `${p.title} ${p.title} ${p.text}` })));
  const q = index.embed(question);
  const ranked = usable
    .map((p, i) => ({ p, score: cosine(q, index.vector(String(i))!) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best || best.score < 0.04) {
    const topics = usable.slice(0, 6).map((p) => `- ${p.title}`).join('\n');
    return {
      answer: `I couldn't find that in this lesson. Ask for a summary, or about one of its topics:\n${topics}`,
      sources: [],
      confidence: round(best?.score ?? 0),
    };
  }

  const qTerms = new Set(tokenize(question));
  const picked = ranked.slice(0, 2).filter((r, i) => i === 0 || r.score > best.score * 0.6);
  const parts = picked.map(({ p }) => {
    const sentences = p.text.match(/[^.!?]+[.!?]+/g) ?? [p.text];
    const scored = sentences.map((s, idx) => ({ s: s.trim(), idx, hits: tokenize(s).filter((t) => qTerms.has(t)).length }));
    const top = scored
      .filter((x) => x.s.length > 20)
      .sort((a, b) => b.hits - a.hits || a.idx - b.idx)
      .slice(0, 3)
      .sort((a, b) => a.idx - b.idx)
      .map((x) => x.s);
    return `**${p.title}**\n${(top.length ? top : sentences.slice(0, 2)).join(' ')}`;
  });

  return {
    answer: `Here is what this lesson says about that:\n\n${parts.join('\n\n')}`,
    sources: picked.map(({ p }) => p.title),
    confidence: round(best.score),
  };
}

const round = (x: number) => Math.round(x * 1000) / 1000;
