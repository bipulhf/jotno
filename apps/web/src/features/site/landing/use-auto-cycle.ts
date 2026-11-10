import { useEffect, useState } from 'react'

/**
 * Index that moves to the next of `count` items every `ms`, unless paused or the person asked for
 * reduced motion (then it only changes when they pick an item).
 */
export function useAutoCycle(count: number, ms: number, paused: boolean): [number, (i: number) => void] {
  const [index, setIndex] = useState(0)
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new index (also a manual pick) restarts the timer
  useEffect(() => {
    if (paused || reduced) return
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), ms)
    return () => window.clearTimeout(id)
  }, [index, paused, reduced, count, ms])
  return [index, setIndex]
}
