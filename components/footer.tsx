'use client'

import { Magnetic } from '@/components/magnetic'

export function Footer() {
  const backToTop = () => {
    const target = document.getElementById('hero') ?? document.body
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <footer className="relative w-full overflow-hidden border-t border-border">
      {/* Enormous clipped wordmark behind the footer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center"
      >
        <span className="translate-y-[38%] whitespace-nowrap font-display text-[26vw] font-semibold leading-none tracking-tight text-foreground opacity-[0.06]">
          ASHRAF DIAB
        </span>
      </div>

      <div className="relative z-10 flex items-center justify-between px-6 py-8 text-xs uppercase tracking-[0.18em] text-foreground/50 md:px-10">
        <span>&copy; 2026 Ashraf Diab</span>
        <Magnetic strength={0.4}>
          <button
            type="button"
            onClick={backToTop}
            className="transition-colors duration-500 ease-out hover:text-foreground"
          >
            Back to top
          </button>
        </Magnetic>
      </div>
    </footer>
  )
}
