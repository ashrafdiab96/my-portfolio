import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { notFound } from 'next/navigation'
import { assetType } from '@/lib/article-assets'
import { ARTICLES_DIR, getArticles } from '@/lib/articles'

/** Images and attachments of the articles this build may show. They are not in public/,
 *  because everything there is served even when its article is hidden. */
export const dynamic = 'force-static'
export const dynamicParams = false

type Params = { slug: string; file: string }

export const generateStaticParams = (): Params[] =>
  getArticles().flatMap(({ slug, assets }) => assets.map((file) => ({ slug, file })))

export async function GET(_request: Request, { params }: { params: Promise<Params> }) {
  const { slug, file } = await params
  const article = getArticles().find((item) => item.slug === slug)
  if (!article?.assets.includes(file)) notFound()
  return new Response(new Uint8Array(await readFile(join(ARTICLES_DIR, slug, file))), {
    headers: { 'Content-Type': assetType(file) },
  })
}
