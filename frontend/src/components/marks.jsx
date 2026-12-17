import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import { cx } from './ui'

/*
 * The landing page's editorial pieces, shared so every page speaks the same language:
 * a pill label, a yellow highlighter that sweeps in, and a block that lifts into place.
 */

const EASE_OUT = [0.16, 1, 0.3, 1]

/** Fades and lifts its content into place the first time it scrolls into view. */
export function Up({ as = 'div', delay = 0, y = 36, className, children, ...rest }) {
  const Tag = motion[as]
  return (
    <Tag className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 1, ease: EASE_OUT, delay }} {...rest}>
      {children}
    </Tag>
  )
}

/** A yellow highlighter that sweeps across its words once they are on screen. */
export function Mark({ children, delay = 0.25 }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, margin: '0px 0px -12% 0px' })
  return <mark ref={ref} className={cx('lp-mark', seen && 'is-in')} style={{ transitionDelay: `${delay}s` }}>{children}</mark>
}

export function Pill({ children, className }) {
  return <span className={cx('lp-pill', className)}><i aria-hidden />{children}</span>
}
