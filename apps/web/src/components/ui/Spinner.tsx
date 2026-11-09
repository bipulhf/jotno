export function Spinner({ label }: { label?: string }) {
  const ring = (
    <span
      aria-hidden
      className="inline-block size-5 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  )
  if (!label) return ring
  return (
    <span role="status" className="inline-flex">
      {ring}
      <span className="sr-only">{label}</span>
    </span>
  )
}
