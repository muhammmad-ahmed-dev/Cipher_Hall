import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowDown, ArrowLeft, ArrowUp, Code2, Eye, FileText, ListChecks, MessageSquareWarning, Pencil, Plus, Send, Trash2, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { CourseThumb } from '../../components/CourseCard'
import { Badge, Button, ErrorState, Field, Modal, Skeleton, Spinner, StatusBadge, Tabs, cx } from '../../components/ui'
import { api, errorMessage } from '../../lib/api'
import { formatHours, levelLabel } from '../../lib/format'
import { useApi, useDocumentTitle } from '../../lib/hooks'
import { Forbidden, NotFound } from '../Status'

let seq = 0
const nextKey = () => `k${++seq}`

/* ----------------------------------------------------------------------------
 * Course details
 * ------------------------------------------------------------------------- */

const courseSchema = z.object({
  title: z.string().trim().min(5, 'Use at least 5 characters').max(150, 'Use 150 characters or fewer'),
  description: z.string().trim().min(20, 'Describe the course in at least 20 characters').max(5000, 'Use 5000 characters or fewer'),
  categoryId: z.coerce.number().int().min(1, 'Choose a track'),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  tags: z.string().max(500),
})

const toTags = (s) => [...new Set(s.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 10)

function CourseForm({ course, onSaved }) {
  const navigate = useNavigate()
  const categories = useApi('/categories')
  const { register, handleSubmit, reset, setValue, getValues, formState } = useForm({
    resolver: zodResolver(courseSchema),
    defaultValues: {
      title: course?.title ?? '',
      description: course?.description ?? '',
      categoryId: course?.category.id ?? '',
      level: course?.level ?? 'BEGINNER',
      tags: course?.tags?.join(', ') ?? '',
    },
  })
  const e = formState.errors

  // The track list loads after the form: once its options exist, show the course's track in the select again.
  useEffect(() => {
    if (categories.data) setValue('categoryId', getValues('categoryId') || course?.category.id || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.data])

  const submit = async (values) => {
    const payload = { ...values, tags: toTags(values.tags) }
    try {
      if (course) {
        await api.patch(`/courses/${course.id}`, payload)
        reset(values)
        toast.success('Course details saved')
        onSaved?.()
      } else {
        const { data } = await api.post('/courses', payload)
        toast.success('Draft created. Add your first lesson.')
        navigate(`/studio/courses/${data.slug}?tab=lessons`, { replace: true })
      }
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="panel space-y-5 p-6" noValidate>
      <Field label="Title" htmlFor="title" error={e.title?.message}>
        <input id="title" className="field" placeholder="Threat modeling with STRIDE" {...register('title')} />
      </Field>
      <Field label="Description" htmlFor="description" error={e.description?.message} hint="Who the course is for and what they will be able to do afterwards.">
        <textarea id="description" rows={5} className="field" {...register('description')} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Track" htmlFor="categoryId" error={e.categoryId?.message}>
          <select id="categoryId" className="field" {...register('categoryId')}>
            <option value="">Choose a track</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Level" htmlFor="level" error={e.level?.message}>
          <select id="level" className="field" {...register('level')}>
            {Object.entries(levelLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Tags" htmlFor="tags" error={e.tags?.message} hint="Separate with commas, up to 10. Tags feed the recommender and search.">
        <input id="tags" className="field" placeholder="stride, threat modeling, design review" {...register('tags')} />
      </Field>
      <Button type="submit" loading={formState.isSubmitting} disabled={course && !formState.isDirty}>
        {course ? 'Save details' : 'Create draft'}
      </Button>
    </form>
  )
}

function ThumbnailPanel({ course, onSaved }) {
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const upload = async (file) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) return toast.error('Choose a PNG, JPEG, WebP or GIF image')
    if (file.size > 2 * 1024 * 1024) return toast.error('Choose an image smaller than 2 MB')
    const form = new FormData()
    form.append('file', file)
    setBusy(true)
    try {
      await api.post(`/courses/${course.id}/thumbnail`, form)
      toast.success('Cover image updated')
      onSaved()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
      ref.current.value = ''
    }
  }
  return (
    <section className="panel p-5">
      <h2 className="text-lg">Cover image</h2>
      <div className="mt-3 aspect-video overflow-hidden rounded-[var(--radius-control)] border border-line-soft">
        <CourseThumb course={course} className="h-full" />
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(ev) => upload(ev.target.files?.[0])} />
      <Button variant="secondary" icon={Upload} loading={busy} className="mt-3 w-full" onClick={() => ref.current.click()}>Upload image</Button>
      <p className="mt-2 text-sm text-faint">16:9 works best. Up to 2 MB.</p>
    </section>
  )
}

/* ----------------------------------------------------------------------------
 * Lesson editor
 * ------------------------------------------------------------------------- */

const KINDS = [
  { value: 'TEXT', label: 'Text', icon: FileText },
  { value: 'CODE', label: 'Code', icon: Code2 },
]

const blankSection = (kind = 'TEXT') => ({ key: nextKey(), kind, title: '', body: '', imageUrl: '', codeLanguage: kind === 'CODE' ? 'python' : '' })

function isUrl(s) {
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

function validateLesson(f) {
  const e = {}
  if (f.title.trim().length < 3 || f.title.trim().length > 200) e.title = 'Use 3 to 200 characters'
  const d = Number(f.durationMinutes)
  if (!Number.isInteger(d) || d < 1 || d > 600) e.durationMinutes = 'Enter whole minutes from 1 to 600'
  const objectives = f.objectives.split('\n').map((s) => s.trim()).filter(Boolean)
  if (objectives.length > 12) e.objectives = 'List at most 12 objectives'
  if (objectives.some((o) => o.length > 400)) e.objectives = 'Keep each objective under 400 characters'
  if (!f.sections.length) e.sections = 'Add at least one section'
  f.sections.forEach((s, i) => {
    if (!s.title.trim()) e[`${i}.title`] = 'Give the section a title'
    if (!s.body.trim()) e[`${i}.body`] = s.kind === 'CODE' ? 'Add the code' : 'Write the section text'
    if (s.kind === 'CODE' && !s.codeLanguage.trim()) e[`${i}.codeLanguage`] = 'Name the language'
    if (s.imageUrl.trim() && !isUrl(s.imageUrl.trim())) e[`${i}.imageUrl`] = 'Enter a full URL starting with https://, or leave it empty'
  })
  return { errors: e, objectives }
}

function SectionEditor({ s, i, count, errors, onChange, onMove, onRemove }) {
  const set = (patch) => onChange({ ...s, ...patch })
  const id = (f) => `section-${s.key}-${f}`
  return (
    <li className="rounded-[var(--radius-panel)] border border-line bg-deep/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-display text-faint">{i + 1}</span>
          <div className="flex rounded-full border border-line p-0.5" role="radiogroup" aria-label={`Section ${i + 1} type`}>
            {KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                role="radio"
                aria-checked={s.kind === k.value}
                onClick={() => set({ kind: k.value, codeLanguage: k.value === 'CODE' && !s.codeLanguage ? 'python' : s.codeLanguage })}
                className={cx('flex items-center gap-1.5 rounded-full px-3 py-1 text-sm transition-colors', s.kind === k.value ? 'bg-accent/15 text-paper' : 'text-mute hover:text-paper')}
              >
                <k.icon className="size-3.5" aria-hidden />{k.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" icon={ArrowUp} disabled={i === 0} onClick={() => onMove(-1)} aria-label={`Move section ${i + 1} up`} />
          <Button variant="ghost" size="sm" icon={ArrowDown} disabled={i === count - 1} onClick={() => onMove(1)} aria-label={`Move section ${i + 1} down`} />
          <Button variant="ghost" size="sm" icon={Trash2} disabled={count === 1} onClick={onRemove} aria-label={`Remove section ${i + 1}`} />
        </div>
      </div>
      <div className="space-y-4">
        <div className={cx('grid gap-4', s.kind === 'CODE' && 'sm:grid-cols-[1fr_10rem]')}>
          <Field label="Section title" htmlFor={id('title')} error={errors[`${i}.title`]}>
            <input id={id('title')} className="field" value={s.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          {s.kind === 'CODE' && (
            <Field label="Language" htmlFor={id('lang')} error={errors[`${i}.codeLanguage`]}>
              <input id={id('lang')} className="field font-mono" value={s.codeLanguage} onChange={(e) => set({ codeLanguage: e.target.value })} placeholder="python" />
            </Field>
          )}
        </div>
        <Field label="Image URL (optional)" htmlFor={id('img')} error={errors[`${i}.imageUrl`]} hint="A diagram or screenshot shown with this section.">
          <input id={id('img')} className="field" value={s.imageUrl} onChange={(e) => set({ imageUrl: e.target.value })} placeholder="https://images.unsplash.com/..." />
        </Field>
        <Field
          label={s.kind === 'CODE' ? 'Code' : 'Text'}
          htmlFor={id('body')}
          error={errors[`${i}.body`]}
          hint={s.kind === 'TEXT' ? 'HTML is allowed: <p>, <ul>, <ol>, <strong>, <code>, <pre>, <a>. Scripts and event handlers are removed when you save.' : undefined}
        >
          <textarea
            id={id('body')}
            rows={7}
            spellCheck={s.kind !== 'CODE'}
            className={cx('field', s.kind === 'CODE' && 'font-mono text-sm')}
            value={s.body}
            onChange={(e) => set({ body: e.target.value })}
          />
        </Field>
      </div>
    </li>
  )
}

function LessonForm({ courseId, lesson, onSaved, onCancel }) {
  const [form, setForm] = useState(() => ({
    title: lesson?.title ?? '',
    durationMinutes: lesson?.durationMinutes ?? 15,
    overview: lesson?.overview ?? '',
    objectives: (lesson?.objectives ?? []).join('\n'),
    sections: lesson?.sections?.length
      ? lesson.sections.map((s) => ({ key: nextKey(), kind: s.kind, title: s.title, body: s.body, imageUrl: s.imageUrl ?? '', codeLanguage: s.codeLanguage ?? '' }))
      : [blankSection()],
  }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const setSection = (i, s) => set({ sections: form.sections.map((x, j) => (j === i ? s : x)) })
  const move = (i, dir) => {
    const next = [...form.sections]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    set({ sections: next })
  }

  const save = async (ev) => {
    ev.preventDefault()
    const { errors: errs, objectives } = validateLesson(form)
    setErrors(errs)
    if (Object.keys(errs).length) return toast.error('Fix the highlighted fields first')
    const payload = {
      title: form.title.trim(),
      overview: form.overview.trim(),
      durationMinutes: Number(form.durationMinutes),
      objectives,
      sections: form.sections.map((s) => ({
        kind: s.kind,
        title: s.title.trim(),
        body: s.body,
        ...(s.imageUrl.trim() ? { imageUrl: s.imageUrl.trim() } : {}),
        ...(s.kind === 'CODE' ? { codeLanguage: s.codeLanguage.trim() } : {}),
      })),
    }
    setSaving(true)
    try {
      const { data } = lesson ? await api.patch(`/lessons/${lesson.id}`, payload) : await api.post(`/courses/${courseId}/lessons`, payload)
      toast.success(lesson ? 'Lesson saved' : 'Lesson added. You can add a quiz below.')
      onSaved(data.id)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="panel space-y-5 p-6" noValidate>
      <h2 className="text-xl">{lesson ? 'Edit lesson' : 'New lesson'}</h2>
      <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
        <Field label="Lesson title" htmlFor="lesson-title" error={errors.title}>
          <input id="lesson-title" className="field" value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Minutes" htmlFor="lesson-minutes" error={errors.durationMinutes}>
          <input id="lesson-minutes" type="number" min={1} max={600} className="field" value={form.durationMinutes} onChange={(e) => set({ durationMinutes: e.target.value })} />
        </Field>
      </div>
      <Field label="Overview" htmlFor="lesson-overview" hint="One or two sentences shown at the top of the lesson.">
        <textarea id="lesson-overview" rows={2} className="field" value={form.overview} onChange={(e) => set({ overview: e.target.value })} />
      </Field>
      <Field label="Learning objectives" htmlFor="lesson-objectives" error={errors.objectives} hint="One per line.">
        <textarea id="lesson-objectives" rows={3} className="field" value={form.objectives} onChange={(e) => set({ objectives: e.target.value })} />
      </Field>

      <div>
        <h3 className="label">Sections</h3>
        {errors.sections && <p className="mb-2 text-sm text-fail" role="alert">{errors.sections}</p>}
        <ol className="space-y-3">
          {form.sections.map((s, i) => (
            <SectionEditor
              key={s.key}
              s={s}
              i={i}
              count={form.sections.length}
              errors={errors}
              onChange={(next) => setSection(i, next)}
              onMove={(dir) => move(i, dir)}
              onRemove={() => set({ sections: form.sections.filter((_, j) => j !== i) })}
            />
          ))}
        </ol>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-mute">Add a section:</span>
          {KINDS.map((k) => (
            <Button key={k.value} variant="secondary" size="sm" icon={k.icon} disabled={form.sections.length >= 40} onClick={() => set({ sections: [...form.sections, blankSection(k.value)] })}>
              {k.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line-soft pt-5">
        <Button type="submit" loading={saving}>{lesson ? 'Save lesson' : 'Add lesson'}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

/* ----------------------------------------------------------------------------
 * Quiz editor
 * ------------------------------------------------------------------------- */

const blankQuestion = () => ({ key: nextKey(), prompt: '', explanation: '', options: [{ key: nextKey(), label: '' }, { key: nextKey(), label: '' }], correct: 0 })

function validateQuiz(q) {
  const e = {}
  const p = Number(q.passingScore)
  if (!Number.isInteger(p) || p < 1 || p > 100) e.passingScore = 'Enter a whole percentage from 1 to 100'
  if (!q.questions.length) e.questions = 'Add at least one question'
  q.questions.forEach((x, i) => {
    if (x.prompt.trim().length < 5) e[`${i}.prompt`] = 'Write a question of at least 5 characters'
    if (x.options.some((o) => !o.label.trim())) e[`${i}.options`] = 'Fill in every answer or remove the empty ones'
  })
  return e
}

function QuizForm({ lessonId, quiz, onSaved }) {
  const [form, setForm] = useState(() => ({
    passingScore: quiz?.passingScore ?? 70,
    questions: quiz?.questions?.length
      ? quiz.questions.map((q) => ({
          key: nextKey(),
          prompt: q.prompt,
          explanation: q.explanation ?? '',
          options: q.options.map((o) => ({ key: nextKey(), label: o.label })),
          correct: Math.max(0, q.options.findIndex((o) => o.isCorrect)),
        }))
      : [blankQuestion()],
  }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const setQ = (i, patch) => setForm((f) => ({ ...f, questions: f.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) }))

  const save = async (ev) => {
    ev.preventDefault()
    const errs = validateQuiz(form)
    setErrors(errs)
    if (Object.keys(errs).length) return toast.error('Fix the highlighted questions first')
    setSaving(true)
    try {
      await api.put(`/lessons/${lessonId}/quiz`, {
        passingScore: Number(form.passingScore),
        questions: form.questions.map((q) => ({ prompt: q.prompt.trim(), explanation: q.explanation.trim(), options: q.options.map((o) => o.label.trim()), correctIndex: q.correct })),
      })
      toast.success('Quiz saved')
      onSaved?.()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="panel space-y-5 p-6" noValidate>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl">Lesson quiz</h2>
          <p className="mt-1 text-sm text-mute">Mark the correct answer for each question. Saving replaces all of the quiz's questions.</p>
        </div>
        <div className="w-36">
          <Field label="Pass mark (%)" htmlFor="passing" error={errors.passingScore}>
            <input id="passing" type="number" min={1} max={100} className="field" value={form.passingScore} onChange={(e) => setForm((f) => ({ ...f, passingScore: e.target.value }))} />
          </Field>
        </div>
      </div>
      {errors.questions && <p className="text-sm text-fail" role="alert">{errors.questions}</p>}

      <ol className="space-y-4">
        {form.questions.map((q, i) => (
          <li key={q.key} className="rounded-[var(--radius-panel)] border border-line bg-deep/40 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-faint">Question {i + 1}</span>
              <Button variant="ghost" size="sm" icon={Trash2} disabled={form.questions.length === 1} onClick={() => setForm((f) => ({ ...f, questions: f.questions.filter((_, j) => j !== i) }))} aria-label={`Remove question ${i + 1}`} />
            </div>
            <div className="space-y-4">
              <Field label="Question" htmlFor={`q-${q.key}`} error={errors[`${i}.prompt`]}>
                <textarea id={`q-${q.key}`} rows={2} className="field" value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} />
              </Field>
              <fieldset>
                <legend className="label">Answers</legend>
                <ul className="space-y-2">
                  {q.options.map((o, oi) => (
                    <li key={o.key} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${q.key}`}
                        checked={q.correct === oi}
                        onChange={() => setQ(i, { correct: oi })}
                        className="size-4 shrink-0 accent-[var(--color-pass)]"
                        aria-label={`Answer ${oi + 1} is correct`}
                      />
                      <input
                        className={cx('field', q.correct === oi && 'border-pass/60')}
                        value={o.label}
                        placeholder={`Answer ${oi + 1}`}
                        aria-label={`Answer ${oi + 1}`}
                        onChange={(e) => setQ(i, { options: q.options.map((x, j) => (j === oi ? { ...x, label: e.target.value } : x)) })}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={X}
                        disabled={q.options.length <= 2}
                        aria-label={`Remove answer ${oi + 1}`}
                        onClick={() => setQ(i, { options: q.options.filter((_, j) => j !== oi), correct: q.correct === oi ? 0 : q.correct > oi ? q.correct - 1 : q.correct })}
                      />
                    </li>
                  ))}
                </ul>
                {errors[`${i}.options`] && <p className="mt-1.5 text-sm text-fail" role="alert">{errors[`${i}.options`]}</p>}
                {q.options.length < 6 && (
                  <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={() => setQ(i, { options: [...q.options, { key: nextKey(), label: '' }] })}>Add answer</Button>
                )}
              </fieldset>
              <Field label="Explanation" htmlFor={`x-${q.key}`} hint="Shown to students after they submit.">
                <textarea id={`x-${q.key}`} rows={2} className="field" value={q.explanation} onChange={(e) => setQ(i, { explanation: e.target.value })} />
              </Field>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2 border-t border-line-soft pt-5">
        <Button type="submit" loading={saving}>Save quiz</Button>
        <Button variant="secondary" icon={Plus} disabled={form.questions.length >= 30} onClick={() => setForm((f) => ({ ...f, questions: [...f.questions, blankQuestion()] }))}>Add question</Button>
      </div>
    </form>
  )
}

function LessonWorkspace({ courseId, lessonId, onSaved, onQuizSaved, onClose }) {
  const lesson = useApi(lessonId ? `/lessons/${lessonId}` : null)
  const quiz = useApi(lessonId ? `/lessons/${lessonId}/quiz` : null)
  const quizMissing = quiz.error?.response?.status === 404

  return (
    <div className="space-y-5">
      <button onClick={onClose} className="flex items-center gap-1.5 text-mute hover:text-paper">
        <ArrowLeft className="size-4" aria-hidden />All lessons
      </button>
      {lesson.error && <ErrorState error={lesson.error} onRetry={lesson.reload} />}
      {lessonId && !lesson.data && !lesson.error ? (
        <Skeleton className="h-96" />
      ) : (
        !lesson.error && <LessonForm key={lesson.data?.id ?? 'new'} courseId={courseId} lesson={lesson.data} onSaved={onSaved} onCancel={onClose} />
      )}
      {lessonId && (quiz.data || quizMissing) && <QuizForm key={quiz.data?.id ?? 'new-quiz'} lessonId={lessonId} quiz={quiz.data} onSaved={onQuizSaved} />}
      {lessonId && quiz.loading && !quiz.data && !quizMissing && <Spinner label="Loading the quiz" />}
    </div>
  )
}

/* ----------------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------------- */

function LessonList({ course, onEdit, onAdd, reload }) {
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    setBusy(true)
    try {
      await api.delete(`/lessons/${deleting.id}`)
      toast.success('Lesson deleted')
      setDeleting(null)
      reload()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {course.lessons.length === 0 ? (
        <div className="panel p-8 text-center">
          <ListChecks className="mx-auto size-8 text-faint" aria-hidden />
          <p className="mt-3 text-lg">No lessons yet</p>
          <p className="mt-1 text-mute">A course needs at least one lesson before it can be sent for review.</p>
          <Button icon={Plus} className="mt-5" onClick={onAdd}>Add the first lesson</Button>
        </div>
      ) : (
        <>
          <ol className="panel divide-y divide-line-soft">
            {course.lessons.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-accent/[0.05] sm:gap-4">
                <span className="w-7 shrink-0 text-right font-display text-faint">{l.position}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate">{l.title}</p>
                  <p className="text-sm text-mute">
                    {l.durationMinutes} min, {l.sectionCount} {l.sectionCount === 1 ? 'section' : 'sections'}
                    {l.hasQuiz ? ', quiz' : ''}
                  </p>
                </div>
                {!l.hasQuiz && <Badge tone="signal" className="max-sm:hidden">No quiz</Badge>}
                <Button variant="secondary" size="sm" icon={Pencil} onClick={() => onEdit(l.id)}>Edit</Button>
                <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setDeleting(l)} aria-label={`Delete ${l.title}`} />
              </li>
            ))}
          </ol>
          <Button icon={Plus} className="mt-4" onClick={onAdd}>Add lesson</Button>
        </>
      )}

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete this lesson?">
        <p className="text-mute">“{deleting?.title}” and its quiz will be removed. Students lose their progress on it. This cannot be undone.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>Keep lesson</Button>
          <Button variant="danger" icon={Trash2} loading={busy} onClick={remove}>Delete lesson</Button>
        </div>
      </Modal>
    </div>
  )
}

function EditCourse({ slug }) {
  const navigate = useNavigate()
  const course = useApi(`/courses/${slug}`)
  const [tab, setTab] = useState(() => (new URLSearchParams(window.location.search).get('tab') === 'lessons' ? 'lessons' : 'details'))
  const [editing, setEditing] = useState(null) // lesson id, 'new', or null
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(null)
  useDocumentTitle(course.data ? `Edit: ${course.data.title}` : 'Edit course')

  if (course.error?.response?.status === 404) return <NotFound />
  if (course.error) return <ErrorState error={course.error} onRetry={course.reload} />
  if (!course.data) return <Spinner label="Loading the course" />
  const c = course.data
  if (!c.viewer.canEdit) return <Forbidden />
  const canSubmit = ['DRAFT', 'REJECTED'].includes(c.status)

  const submit = async () => {
    setBusy('submit')
    try {
      await api.post(`/courses/${c.id}/submit`)
      toast.success('Sent for review. You will get a notification when an administrator decides.')
      course.reload()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }
  const remove = async () => {
    setBusy('delete')
    try {
      await api.delete(`/courses/${c.id}`)
      toast.success('Course deleted')
      navigate('/studio', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
      setBusy(null)
    }
  }

  return (
    <div>
      <Link to="/studio" className="mb-4 inline-flex items-center gap-1.5 text-mute hover:text-paper">
        <ArrowLeft className="size-4" aria-hidden />Instructor studio
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={c.status} />
            <span className="text-sm text-mute">{c.lessons.length} {c.lessons.length === 1 ? 'lesson' : 'lessons'}, {formatHours(c.totalMinutes)}</span>
          </div>
          <h1 className="silver mt-3 text-[2rem] sm:text-[2.8rem]">{c.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Eye} to={`/courses/${c.slug}`}>Preview</Button>
          {canSubmit && <Button icon={Send} loading={busy === 'submit'} disabled={!c.lessons.length} onClick={submit} title={c.lessons.length ? undefined : 'Add a lesson first'}>Submit for review</Button>}
          <Button variant="ghost" icon={Trash2} onClick={() => setConfirmDelete(true)} aria-label="Delete course" />
        </div>
      </div>

      {c.status === 'REJECTED' && c.reviewNote && (
        <div className="mb-6 flex gap-3 rounded-[var(--radius-panel)] border border-fail/30 bg-fail/[0.06] p-4" role="note">
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0 text-fail" aria-hidden />
          <div>
            <p className="font-medium">The reviewer asked for changes</p>
            <p className="mt-1 text-mute">{c.reviewNote}</p>
            <p className="mt-2 text-sm text-faint">Make the changes, then submit the course again.</p>
          </div>
        </div>
      )}
      {c.status === 'PENDING_REVIEW' && (
        <p className="mb-6 rounded-[var(--radius-panel)] border border-ice/30 bg-ice/[0.06] p-4 text-[15px]">
          This course is waiting for an administrator. You can keep editing; the reviewer sees the latest version.
        </p>
      )}

      <Tabs
        value={tab}
        onChange={(v) => {
          setTab(v)
          setEditing(null)
        }}
        tabs={[
          { value: 'details', label: 'Details', icon: FileText },
          { value: 'lessons', label: 'Lessons and quizzes', icon: ListChecks, count: c.lessons.length },
        ]}
      />

      {tab === 'details' && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <CourseForm course={c} onSaved={course.reload} />
          <div><ThumbnailPanel course={c} onSaved={course.reload} /></div>
        </div>
      )}
      {tab === 'lessons' &&
        (editing ? (
          <LessonWorkspace
            key={editing}
            courseId={c.id}
            lessonId={editing === 'new' ? null : editing}
            onSaved={(id) => {
              course.reload()
              setEditing(id)
            }}
            onQuizSaved={course.reload}
            onClose={() => setEditing(null)}
          />
        ) : (
          <LessonList course={c} onEdit={setEditing} onAdd={() => setEditing('new')} reload={course.reload} />
        ))}

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this course?">
        <p className="text-mute">“{c.title}”, its lessons and quizzes will be removed permanently. Courses with enrolled students can only be removed by an administrator.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep course</Button>
          <Button variant="danger" icon={Trash2} loading={busy === 'delete'} onClick={remove}>Delete course</Button>
        </div>
      </Modal>
    </div>
  )
}

export default function CourseEditor() {
  const { slug } = useParams()
  return slug ? <EditCourse key={slug} slug={slug} /> : <NewCourse />
}

function NewCourse() {
  useDocumentTitle('New course')
  return (
    <div className="max-w-3xl">
      <Link to="/studio" className="mb-4 inline-flex items-center gap-1.5 text-mute hover:text-paper">
        <ArrowLeft className="size-4" aria-hidden />Instructor studio
      </Link>
      <h1 className="silver text-[2.4rem] sm:text-[3.4rem]">New course</h1>
      <p className="mt-4 mb-9 max-w-xl text-[17px] text-mute">Start with the basics. You add lessons and quizzes next, then send the course for review.</p>
      <CourseForm />
    </div>
  )
}
