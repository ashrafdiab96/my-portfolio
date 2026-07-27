'use client'

import { useEffect, useRef, useState } from 'react'

export function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine) return

    setEnabled(true)
    document.documentElement.classList.add('cursor-none')

    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const ring = { x: mouse.x, y: mouse.y }
    let hovering = false
    let visible = false
    let raf = 0

    const setDot = () => {
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0) translate(-50%, -50%)`
      }
    }

    const onMove = (e: MouseEvent) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      setDot()

      if (!visible) {
        visible = true
        dotRef.current?.classList.add('is-visible')
        ringRef.current?.classList.add('is-visible')
      }

      const target = e.target as Element | null
      const interactive = !!target?.closest?.(
        'a, button, [data-cursor="interactive"]',
      )
      if (interactive !== hovering) {
        hovering = interactive
        ringRef.current?.classList.toggle('cursor-ring--active', hovering)
        dotRef.current?.classList.toggle('cursor-dot--active', hovering)
      }
    }

    const onLeave = () => {
      visible = false
      dotRef.current?.classList.remove('is-visible')
      ringRef.current?.classList.remove('is-visible')
    }

    const tick = () => {
      const lag = reduce ? 1 : 0.18
      ring.x += (mouse.x - ring.x) * lag
      ring.y += (mouse.y - ring.y) * lag
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0) translate(-50%, -50%)`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    window.addEventListener('mousemove', onMove)
    document.addEventListener('mouseleave', onLeave)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      document.documentElement.classList.remove('cursor-none')
    }
  }, [])

  if (!enabled) return null

  return (
    <>
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
    </>
  )
}
