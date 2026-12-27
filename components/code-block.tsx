import { bundledLanguages, codeToTokens, type BundledLanguage } from 'shiki'
import { CopyButton } from './copy-button'

const isSupported = (language: string): language is BundledLanguage => language in bundledLanguages

/** Highlighted at build time. Tokens are rendered as React text, so article
 *  code is never injected as HTML. */
export async function CodeBlock({ code, language }: { code: string; language: string }) {
  const { tokens } = await codeToTokens(code, {
    lang: isSupported(language) ? language : 'text',
    theme: 'github-dark-default',
  })

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-1.5 text-xs text-subtle">
        <span>{language}</span>
        <CopyButton text={code} label="Copy" subject={`${language} code`} />
      </div>
      <pre
        tabIndex={0}
        role="group"
        aria-label={`${language} code example`}
        className="overflow-x-auto p-4 font-mono text-[0.8125rem] leading-6 focus-visible:-outline-offset-2"
      >
        <code>
          {tokens.map((line, i) => (
            <span key={i} className="block min-h-6">
              {line.map((token) => (
                <span key={token.offset} style={{ color: token.color }}>
                  {token.content}
                </span>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
