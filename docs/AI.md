# CipherHall: AI features

Material for report section 15. CipherHall has two intelligent features:

1. **Course recommender**: a hybrid, explainable recommender, evaluated offline against a baseline.
2. **AI tutor**: answers questions about the lesson being studied, using Claude or a free OpenRouter model when configured and a local retrieval engine otherwise.

Both run inside the NestJS API ([backend/src/ai](../backend/src/ai)). Flow diagrams are in [DIAGRAMS.md § 8](DIAGRAMS.md#8-ai-feature-flow).

---

## 1. Course recommender

### Problem

A catalog of 60 courses in 12 tracks and 3 levels is too much to browse. Learners need a next step that fits what they have studied, where they are struggling and what level they have reached, and they need to understand *why* it is suggested, or they ignore it.

### Input

| Data | Source |
|---|---|
| Course text: title, description, tags, all lesson titles | `courses`, `course_tags`, `lessons` |
| Course level and track | `courses.level`, `categories` |
| Popularity: average rating, review count, enrollment count | `reviews`, `enrollments` |
| Learner history: enrolled courses, progress, completion, own rating | `enrollments`, `lesson_progress`, `reviews` |
| Learner performance: average quiz score per track | `quiz_attempts` joined to the lesson's course track |

### Algorithm

[recommender.ts](../backend/src/ai/engine/recommender.ts), [tfidf.ts](../backend/src/ai/engine/tfidf.ts). No external library; about 300 lines of TypeScript with unit tests.

1. **TF-IDF index.** Each course becomes a document (title, description, tags, lesson titles). Text is lower-cased, tokenized, stop words and numbers removed. Weights are term frequency × smoothed inverse document frequency `idf = ln((1 + N) / (1 + df)) + 1`, and vectors are L2-normalised.
2. **Learner profile.** The weighted centroid of the vectors of the courses the learner enrolled in. Weight = 1 for a completed course, 0.5–1 by progress otherwise, ±0.25 per star above or below 3 if they rated it.
3. **Score every course the learner has not enrolled in:**

   ```
   score = 0.55 × content       cosine(profile, course vector)
         + 0.20 × weak-area     track where the learner's quiz average < 70% (≥ 2 attempts),
                                 for beginner and intermediate courses only
         + 0.15 × progression   1 if the course is the next level of a track the learner completed,
                                 0.4 for the same level
         + 0.10 × popularity    0.6 × Bayesian-average rating (prior 3.5, weight 5) + 0.4 × log-scaled enrollments
   ```

4. **Diversify:** at most 2 courses from the same track in the top k.
5. **Explain:** each component above a threshold produces a sentence, e.g. *Next level after completing "Computer Networking Basics"*, *Strengthens a weak area: Cryptography (your quiz average is 58%)*, *Highly rated: 4.8/5 from 12 reviews*.
6. **Cold start:** a learner with no enrollments gets `0.6 × popularity + 0.4 × beginner-friendliness`, diversified the same way.

The same index powers **similar courses** on each course page (cosine similarity between course vectors).

### Processing and integration

```
Dashboard (React) ──GET /api/ai/recommendations──▶ AiController ──▶ RecommendationService
        ▲                                                                │
        │                                          model cached 5 min ◀──┤ load features (SQL)
        └──── JSON { items: [{ course, score, reasons, components }] } ◀─┤ load learner history (SQL)
                                                                         └ Recommender.recommend()
```

The fitted index is cached in memory for 5 minutes, so a request costs two SQL queries and a few thousand multiplications (about 30 ms for the full evaluation of 33 learners).

### Output

A ranked list of courses, each with a score, the four component scores and one to three reasons. The dashboard shows the reasons on each card, so the learner sees why it was picked.

### Evaluation

[evaluation.ts](../backend/src/ai/engine/evaluation.ts), live at **Admin › AI evaluation** and `GET /api/ai/evaluation?k=5`.

**Method: leave-one-out.** For every student with at least 3 enrollments, hide their most recent enrollment, rebuild their profile and quiz averages from the rest (quiz attempts in the hidden course are excluded, so nothing leaks), and check where the hidden course lands in the ranking. The same is done for a **popularity baseline** that ranks every course by popularity alone.

| Metric | Meaning |
|---|---|
| HitRate@k | Share of students whose hidden course appears in the top k |
| Precision@k | Hits ÷ k, averaged over students |
| MRR | Mean of 1 / rank of the hidden course |
| Catalog coverage | Share of the catalog that appears in anyone's top k (higher = less "everyone gets the same 5 courses") |

**Results on the seeded data set** (33 students evaluated, 59 published courses; measured on the running API after `npm run db:reset`, 10 Dec 2026):

| k | Model HitRate | Baseline HitRate | Model Precision@k | Baseline Precision@k | Model coverage | Baseline coverage |
|---|---|---|---|---|---|---|
| 3 | 0.545 | 0.152 | 0.182 | 0.051 | 0.644 | 0.102 |
| 5 | 0.636 | 0.182 | 0.127 | 0.036 | 0.780 | 0.153 |
| 10 | 0.667 | 0.333 | 0.067 | 0.033 | 0.915 | 0.237 |

MRR: model 0.432, baseline 0.174. A full evaluation run takes 50–65 ms.

**Reading the results:** at k = 5 the model places the course the student actually took next in their top five for 64% of students, about 3.5 times the popularity baseline (18%), while recommending across 78% of the catalog instead of the same few popular courses. Precision@k falls as k grows because each student has exactly one hidden course; that is expected for leave-one-out.

**Limitation to mention in the viva:** the seeded histories are synthetic (generated to follow track and level progressions), which favours a model that uses track and level. The evaluation code is the same one that would run on real usage data once the platform has users.

---

## 2. AI tutor

### Problem

A learner who gets stuck on a lesson has no one to ask. Generic chatbots answer without knowing what the lesson says and may contradict it.

### Input

The student's question (3–1000 characters), the lesson's title, overview, objectives and all section text, and the last 10 exchanges of this student's conversation about this lesson.

### Algorithm and processing

[tutor.service.ts](../backend/src/ai/tutor.service.ts), [retrieval.ts](../backend/src/ai/engine/retrieval.ts)

**Mode 1: Claude (when `ANTHROPIC_API_KEY` is set).**

- The system prompt contains the full lesson text and the rules: use the lesson as the main source and say when going beyond it; teach defensively (concepts, detection, prevention); stay on the lesson's topic; under 200 words; end with one question that checks understanding.
- The conversation history is replayed so follow-up questions work.
- Model: `claude-opus-5-5` by default (`AI_TUTOR_MODEL`).
- The client has a 20-second timeout and one retry.

**OpenRouter (when `OPENROUTER_API_KEY` is set).** The same prompt and history go to a free open model through OpenRouter. It is used when there is no Anthropic key or Claude gives no answer. `OPENROUTER_MODEL` lists up to three models, tried in order; by default all are free. Free models have request limits; when one is reached, retrieval answers instead.

**Mode 2: retrieval (no key, or the model fails, times out, is rate-limited or declines).** Extractive question answering with no external service:

1. Split the lesson into passages (overview, each section).
2. Build a TF-IDF index over the passages and embed the question in the same space.
3. Rank passages by cosine similarity. Below 0.04, answer honestly that the lesson does not cover it and list its topics.
4. From the best one or two passages, pick the sentences sharing the most terms with the question.
5. Questions about the lesson as a whole ("what is this lesson about?", "summarize this") are answered from the overview and objectives.

Every exchange is stored in `tutor_messages` with its `source` (`llm` or `retrieval`), so the conversation is kept and usage can be analysed (Admin › Overview shows tutor questions).

### Integration

```
TutorDrawer (React) ──POST /api/ai/tutor/:lessonId { question }──▶ AiController
   (20 requests/min)                                                  │ CourseAccessService: enrolled, owner or admin?
                                                                      ▼
                                                                TutorService ──▶ Claude Messages API
                                                                      │ on any failure
                                                                      ▼
                                                                retrieval engine
   ◀── { answer, source: "llm" | "retrieval", sources, model, latencyMs } ──┘
```

Under each answer the drawer says "Answered by AI" or "Answered from the lesson text (offline mode)", followed by the sections the answer was taken from.

### Output

Markdown text (paragraphs, bullet lists, code blocks), rendered as React elements, never as raw HTML, so a model answer cannot inject script into the page.

### Evaluation

| Check | Result |
|---|---|
| Unit tests | Retrieval routes questions to the right passage, admits when a topic is not covered, answers summary questions from the overview, handles empty lessons ([retrieval.spec.ts](../backend/src/ai/engine/retrieval.spec.ts)) |
| Latency | Retrieval answers in under 10 ms; `latencyMs` is returned with every answer so Claude's latency can be measured in use |
| Grounding | The source badge and section list let the learner check the answer against the lesson |
| Reliability | Any model failure falls back to retrieval, so the tutor never returns an error to the student for an AI outage |

---

## Viva quick answers

- **"How does the recommendation work?"** It turns every course into a TF-IDF vector, builds the learner's interest vector from the courses they took (weighted by progress and rating), then scores each new course by text similarity plus three signals: weak tracks from quiz scores, the next level in a track they finished, and popularity. It returns the top results with the reasons.
- **"How do you know it works?"** Leave-one-out evaluation: hide each learner's latest course and see if the model ranks it in the top 5. It does for 64% of learners against 18% for a popularity baseline.
- **"What if the AI API is down?"** The tutor falls back to TF-IDF retrieval over the lesson text, labelled as such. The recommender does not depend on any external API.
- **"Why not just call ChatGPT/Claude for recommendations?"** The recommender must be explainable, fast, free to run and testable offline; a classic hybrid model meets all four, and the LLM is used where language matters: answering questions.
