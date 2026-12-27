import { Magnetic } from '@/components/magnetic'

export function Footer() {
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

      <div className="relative z-10 flex items-center justify-between px-6 py-8 text-xs uppercase tracking-[0.18em] text-subtle md:px-10">
        <span>&copy; 2026 Ashraf Diab</span>
        <Magnetic strength={0.4}>
          <a href="#hero" className="transition-colors duration-500 ease-out hover:text-foreground">
            Back to top
          </a>
        </Magnetic>
      </div>
    </footer>
  )
}
