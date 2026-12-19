import { Star } from 'lucide-react'
import { useId, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage } from '../lib/api'
import { Button, cx } from './ui'

/** Stars and an optional comment. `existing` is the learner's earlier review, if there is one. */
export function ReviewForm({ courseId, existing, onSaved, className = 'panel p-5' }) {
  const commentId = useId()
  const [rating, setRating] = useState(existing?.rating ?? 0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState(existing?.comment ?? '')
  const [saving, setSaving] = useState(false)
  const save = async (e) => {
    e.preventDefault()
    if (!rating) return toast.error('Choose a rating from 1 to 5 stars')
    setSaving(true)
    try {
      await api.put(`/courses/${courseId}/reviews`, { rating, comment: comment.trim() || undefined })
      toast.success(existing ? 'Review updated' : 'Review posted. Thank you!')
      onSaved(rating)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }
  return (
    <form onSubmit={save} className={className}>
      <h3 className="text-lg">{existing ? 'Update your review' : 'Review this course'}</h3>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} className="rounded p-0.5">
            <Star className={cx('size-7 transition-transform', n <= (hover || rating) ? 'scale-110 fill-accent text-accent-hi' : 'text-line')} />
          </button>
        ))}
      </div>
      <label htmlFor={commentId} className="sr-only">Comment</label>
      <textarea id={commentId} value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} placeholder="What did you learn? What could be clearer? (optional)" className="field mt-3" />
      <Button type="submit" className="mt-3" loading={saving}>{existing ? 'Update review' : 'Post review'}</Button>
    </form>
  )
}
