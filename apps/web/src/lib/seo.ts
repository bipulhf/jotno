import { type Locale, translate } from '~/i18n/runtime'

/** The public address of the site (canonical links, sitemaps, social cards). */
export const SITE_URL =
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') || 'https://jotno.bipulhf.dev'
export const OG_IMAGE = `${SITE_URL}/og/jotno-og.png?v=1`

type Meta = Record<string, unknown>
type Link = { rel: string; href: string; [k: string]: string }

/** What a route's `head` receives: the root context carries the page language. */
type HeadCtx = { match: { context: unknown } }

export const localeOf = (ctx: HeadCtx): Locale => {
  const l = (ctx.match.context as { locale?: Locale } | undefined)?.locale
  return l === 'en' ? 'en' : 'bn'
}

/** "Pricing | Jotno" / "দাম ও প্ল্যান | যত্ন"; the home page leads with the brand. */
export const pageTitle = (locale: Locale, title: string) => `${title} | ${translate(locale, 'app.name')}`

/**
 * Head tags for a page. Public pages get a description, canonical link, social card and `index`;
 * private ones (`index: false`) only a title and `noindex`.
 */
export function pageHead(
  ctx: HeadCtx,
  o: {
    /** i18n key prefix under `seo.`: `seo.<key>.title` and `seo.<key>.description`. */
    key: string
    path?: string
    index?: boolean
    /** The full title as is (no " | brand" suffix), e.g. the home page. */
    titleAsIs?: boolean
    jsonLd?: Meta[]
  },
): { meta: Meta[]; links: Link[] } {
  const locale = localeOf(ctx)
  const t = (k: string) => translate(locale, k)
  const raw = t(`seo.${o.key}.title`)
  const title = o.titleAsIs ? raw : pageTitle(locale, raw)
  if (o.index === false) {
    return { meta: [{ title }, { name: 'robots', content: 'noindex, nofollow' }], links: [] }
  }
  const description = t(`seo.${o.key}.description`)
  const url = `${SITE_URL}${o.path ?? '/'}`
  const meta: Meta[] = [
    { title },
    { name: 'description', content: description },
    { name: 'robots', content: 'index, follow, max-image-preview:large' },
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: t('app.name') },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:image', content: OG_IMAGE },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: t('seo.ogAlt') },
    { property: 'og:locale', content: locale === 'bn' ? 'bn_BD' : 'en_US' },
    { property: 'og:locale:alternate', content: locale === 'bn' ? 'en_US' : 'bn_BD' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: OG_IMAGE },
    ...(o.jsonLd ?? []).map((j) => ({ 'script:ld+json': j })),
  ]
  return { meta, links: [{ rel: 'canonical', href: url }] }
}

/** Structured data for the home page: the organisation, the site and the app itself. */
export function homeJsonLd(locale: Locale): Meta[] {
  const t = (k: string) => translate(locale, k)
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Jotno',
      alternateName: 'যত্ন',
      url: SITE_URL,
      logo: `${SITE_URL}/icons/icon-512.png`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: t('app.name'),
      alternateName: locale === 'bn' ? 'Jotno' : 'যত্ন',
      url: SITE_URL,
      inLanguage: ['bn-BD', 'en'],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: t('app.name'),
      url: SITE_URL,
      description: t('seo.home.description'),
      applicationCategory: 'HealthApplication',
      operatingSystem: 'Android, iOS, Web',
      inLanguage: ['bn-BD', 'en'],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' },
    },
  ]
}

/** FAQ structured data from the questions shown on the page. */
export function faqJsonLd(locale: Locale, keys: readonly string[]): Meta {
  const t = (k: string) => translate(locale, k)
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: keys.map((k) => ({
      '@type': 'Question',
      name: t(`site.faq.${k}.q`),
      acceptedAnswer: { '@type': 'Answer', text: t(`site.faq.${k}.a`) },
    })),
  }
}
