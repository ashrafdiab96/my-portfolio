import Markdown, { type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'

export type Heading = { id: string; text: string; level: 2 | 3 }

type Tree = { type: string; tagName?: string; value?: string; children?: Tree[]; properties?: Record<string, unknown> }

export const slugify = (text: string) =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')

const textOf = (node: Tree): string => node.value ?? (node.children ?? []).map(textOf).join('')

/** Collects every link and image the way it will be rendered, so reference links and
 *  bare addresses count too. */
function rehypeAddresses(links: string[], images: string[]) {
  const visit = (node: Tree) => {
    if (node.tagName === 'a') links.push(String(node.properties?.href ?? ''))
    if (node.tagName === 'img') images.push(String(node.properties?.src ?? ''))
    node.children?.forEach(visit)
  }
  return () => visit
}

/** Gives every ## and ### heading its id. The contents list and the rendered
 *  page both go through here, so a link always matches its heading, whatever
 *  formatting or punctuation the heading contains. */
function rehypeHeadingIds(onHeading?: (heading: Heading | { level: 1; text: string }) => void) {
  return () => (tree: Tree) => {
    for (const node of tree.children ?? []) {
      const level = /^h([1-3])$/.exec(node.tagName ?? '')?.[1]
      if (!level) continue
      const text = textOf(node).trim()
      if (level === '1') {
        onHeading?.({ level: 1, text })
        continue
      }
      const id = slugify(text)
      node.properties = { ...node.properties, id }
      onHeading?.({ id, text, level: level === '2' ? 2 : 3 })
    }
  }
}

/** The Markdown settings every article is read with. Raw HTML is not rendered,
 *  and unsafe link protocols are removed (both are react-markdown defaults; do
 *  not add rehype-raw). */
const markdownOptions = (onHeading?: Parameters<typeof rehypeHeadingIds>[0]) =>
  ({
    remarkPlugins: [remarkGfm],
    rehypePlugins: [rehypeHeadingIds(onHeading)],
    skipHtml: true,
  }) satisfies Options

export const articleMarkdown = markdownOptions()

/** The headings, links and images of an article, read from the same tree the page renders. */
export function parseBody(body: string, fail: (message: string) => never) {
  const headings: Heading[] = []
  const links: string[] = []
  const images: string[] = []
  const options = markdownOptions((heading) => {
    if (heading.level === 1) {
      return fail('use "##" for sections: the title is already the page heading')
    }
    if (!heading.id || headings.some(({ id }) => id === heading.id)) {
      fail(`heading "${heading.text}" needs a unique name to be linkable`)
    }
    headings.push(heading)
  })
  Markdown({
    ...options,
    rehypePlugins: [...options.rehypePlugins, rehypeAddresses(links, images)],
    children: body,
  })
  return { headings, links, images }
}
