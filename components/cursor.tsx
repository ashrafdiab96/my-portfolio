'use client'

import { useEffect, useRef } from 'react'

const LAG = 0.18
const SETTLED_PX = 0.1

/** Decorative ring that trails the pointer. The frame loop runs only while the
 *  ring is catching up and stops once it has settled. */
export function Cursor() {
  const ringRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ring = ringRef.current
    const enabled = window.matchMedia(
      '(pointer: fine) and (prefers-reduced-motion: no-preference)',
    ).matches
    if (!ring || !enabled) return

    const target = { x: 0, y: 0 }
    const pos = { x: 0, y: 0 }
    let visible = false
    let raf = 0

    const tick = () => {
      const dx = target.x - pos.x
      const dy = target.y - pos.y
      const settled = Math.abs(dx) < SETTLED_PX && Math.abs(dy) < SETTLED_PX
      pos.x = settled ? target.x : pos.x + dx * LAG
      pos.y = settled ? target.y : pos.y + dy * LAG
      ring.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`
      raf = settled ? 0 : requestAnimationFrame(tick)
    }

    const onMove = (e: MouseEvent) => {
      target.x = e.clientX
      target.y = e.clientY
      if (!visible) {
        visible = true
        pos.x = target.x
        pos.y = target.y
        ring.classList.add('is-visible')
      }
      const interactive =
        e.target instanceof Element &&
        e.target.closest('a, button, summary, input') !== null
      ring.classList.toggle('cursor-ring--active', interactive)
      if (!raf) raf = requestAnimationFrame(tick)
    }

    const onLeave = () => {
      visible = false
      ring.classList.remove('is-visible')
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
}
