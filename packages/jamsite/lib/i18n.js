const SHARED = '*'

function escapeRegExp (str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Languages of the site. Files carry the language as a suffix of their name:
// `home.et.toml`, `about.et.html.hbs`. A file without it is shared by all languages.
class I18n {
  // locales
  // defaultLocale

  constructor ({ locales, defaultLocale } = {}) {
    if (!Array.isArray(locales) || !locales.length ||
      !locales.every((locale) => typeof locale === 'string' && /^[\w-]+$/.test(locale))) {
      throw new Error('Config "i18n.locales" must be a list of language codes, e.g. ["en", "et"]')
    }

    this.locales = [...new Set(locales)]
    this.defaultLocale = defaultLocale ?? this.locales[0]

    if (!this.locales.includes(this.defaultLocale)) {
      throw new Error(`Config "i18n.defaultLocale" must be one of: ${this.locales.join(', ')}`)
    }

    const codes = this.locales.map(escapeRegExp).join('|')
    this.nameRegExp = new RegExp(`^(.*[^/\\\\])\\.(${codes})(\\.[^./\\\\]+)?$`)
  }

  // about.et.html -> { name: 'about.html', locale: 'et' }
  parseName (fullName) {
    const match = this.nameRegExp.exec(fullName)
    return match
      ? { name: match[1] + (match[3] || ''), locale: match[2] }
      : { name: fullName, locale: SHARED }
  }

  // default language keeps its urls, others live under their own prefix
  prefix (locale) {
    return locale === this.defaultLocale ? '/' : `/${locale}/`
  }

  localeByUrl (url, basePath = '/') {
    const base = basePath.endsWith('/') ? basePath : basePath + '/'
    const [segment] = (url.startsWith(base) ? url.substring(base.length) : '').split(/[/?]/, 1)
    return this.locales.includes(segment) ? segment : this.defaultLocale
  }

  // picks a page template for every language, `pageTemplates` is a list of
  // [name, pageTemplate] pairs
  resolvePages (pageTemplates) {
    const pages = new Map()
    for (const [fullName, pageTemplate] of pageTemplates) {
      const { name, locale } = this.parseName(fullName)
      if (!pages.has(name)) pages.set(name, {})
      pages.get(name)[locale] = pageTemplate
    }

    const resolved = []
    for (const [name, variants] of pages) {
      for (const locale of this.locales) {
        // files like robots.txt exist once per site, not once per language
        const shared = locale === this.defaultLocale || name.endsWith('.html')
          ? variants[SHARED]
          : undefined
        const pageTemplate = variants[locale] || shared
        if (pageTemplate) resolved.push({ name, locale, pageTemplate })
      }
    }
    return resolved
  }
}

I18n.SHARED = SHARED

module.exports = I18n
