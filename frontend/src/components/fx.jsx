/** A small mono label that numbers a landing section. */
export function SectionLabel({ n, children }) {
  return (
    <p className="section-label">
      <span>{String(n).padStart(2, '0')}</span>
      {children}
    </p>
  )
}
