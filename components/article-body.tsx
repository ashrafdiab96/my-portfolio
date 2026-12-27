import Image from 'next/image'
import Link from 'next/link'
import { isValidElement, type ReactNode } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { slugify } from '@/lib/articles'
import { parseFlow } from '@/lib/flow-syntax'
import { CodeBlock } from './code-block'
import { ExternalLink } from './external-link'
import { FlowDiagram } from './flow-diagram'

const textOf = (node: ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  return isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : ''
}

function AnchorHeading({ as: Tag, children }: { as: 'h2' | 'h3'; children: ReactNode }) {
  const text = textOf(children)
  const id = slugify(text)
  return (
    <Tag id={id} className="group">
      {children}
      <a
        href={`#${id}`}
        aria-label={`Link to section: ${text}`}
        className="ml-2 inline-block text-subtle opacity-0 transition-opacity hover:text-lime focus-visible:opacity-100 group-hover:opacity-100"
      >
        #
      </a>
    </Tag>
  )
}

/** The file name carries the size, e.g. "queue-1600x900.webp", so the page can
 *  reserve the space before the image loads. */
function ArticleImage({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  const size = /^\/.*-(\d+)x(\d+)\.\w+$/.exec(src)
  if (!size) throw new Error(`Article image "${src}" must be a local path ending in -WIDTHxHEIGHT`)
  if (!alt) throw new Error(`Article image "${src}" needs alternative text`)
  return (
    <figure>
      <Image
        src={src}
        alt={alt}
        width={Number(size[1])}
        height={Number(size[2])}
        sizes="(min-width: 1024px) 44rem, 100vw"
        className="h-auto w-full rounded-lg border border-border"
      />
      {caption && <figcaption className="mt-3 text-sm text-subtle">{caption}</figcaption>}
    </figure>
  )
}

const components: Components = {
  h2: ({ children }) => <AnchorHeading as="h2">{children}</AnchorHeading>,
  h3: ({ children }) => <AnchorHeading as="h3">{children}</AnchorHeading>,
  a: ({ href = '', children }) => {
    if (href.startsWith('#')) return <a href={href}>{children}</a>
    if (href.startsWith('/')) return <Link href={href}>{children}</Link>
    return <ExternalLink href={href}>{children}</ExternalLink>
  },
  // An image on its own line becomes a figure, which cannot sit inside a <p>.
  p: ({ node, children }) => {
    const only = node?.children.length === 1 ? node.children[0] : undefined
    if (only?.type !== 'element' || only.tagName !== 'img') return <p>{children}</p>
    const { src, alt, title } = only.properties
    return (
      <ArticleImage
        src={String(src ?? '')}
        alt={String(alt ?? '')}
        caption={title ? String(title) : undefined}
      />
    )
  },
  pre: ({ children }) => {
    if (!isValidElement<{ className?: string; children?: ReactNode }>(children)) return null
    const code = textOf(children.props.children).replace(/\n$/, '')
    const language = /language-(\S+)/.exec(children.props.className ?? '')?.[1] ?? 'text'
    return language === 'flow' ? (
      <FlowDiagram {...parseFlow(code)} />
    ) : (
      <CodeBlock code={code} language={language} />
    )
  },
  table: ({ children }) => (
    <div tabIndex={0} role="group" aria-label="Table" className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
}

/** Raw HTML in Markdown is not rendered, and unsafe link protocols are removed
 *  (both are react-markdown defaults; do not add rehype-raw). */
export function ArticleBody({ body }: { body: string }) {
  return (
    <div className="article-body">
      <Markdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {body}
      </Markdown>
    </div>
  )
}
