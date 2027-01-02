const DataContext = require('./data-context')
const { SHARED } = require('./i18n')

function isPlainObject (value) {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

// texts missing from `value` are taken from `fallback`, lists are filled item by item
function withFallback (value, fallback) {
  if (value === undefined) return fallback

  if (Array.isArray(value) && Array.isArray(fallback)) {
    const length = Math.max(value.length, fallback.length)
    return Array.from({ length }, (_, i) => withFallback(value[i], fallback[i]))
  }

  if (isPlainObject(value) && isPlainObject(fallback)) {
    const merged = { ...fallback }
    for (const key of Object.keys(value)) {
      merged[key] = withFallback(value[key], fallback[key])
    }
    return merged
  }

  return value
}

function findMissing (value, reference, path) {
  if (reference === undefined) return []
  if (value === undefined) return [path]

  const comparable = (Array.isArray(value) && Array.isArray(reference)) ||
    (isPlainObject(value) && isPlainObject(reference))

  return comparable
    ? Object.keys(reference).flatMap((key) => findMissing(value[key], reference[key], `${path}.${key}`))
    : []
}

function setVariant (sources, name, locale, value) {
  if (!sources.has(name)) sources.set(name, {})
  sources.get(name)[locale] = value
}

// Same interface as DataContext with a separate context for every language
module.exports = class I18nDataContext {
  constructor (i18n) {
    this.i18n = i18n
    this.contexts = {}
    for (const locale of i18n.locales) {
      this.contexts[locale] = new DataContext()
    }

    // name -> { [locale]: value }
    this.staticSources = new Map()
    this.dynamicSources = new Map()
  }

  // plugins read and change static data of the default language
  get static () {
    return this.contexts[this.i18n.defaultLocale].static
  }

  data (contextData, locale = this.i18n.defaultLocale) {
    return this.contexts[locale].data(contextData)
  }

  addStatic (fullName, data) {
    const { name, locale } = this.i18n.parseName(fullName)
    setVariant(this.staticSources, name, locale, data)
    this.updateStatic(name)
  }

  removeStatic (fullName) {
    const { name, locale } = this.i18n.parseName(fullName)
    setVariant(this.staticSources, name, locale, undefined)
    this.updateStatic(name)
  }

  updateStatic (name) {
    const variants = this.staticSources.get(name)
    const fallback = withFallback(variants[this.i18n.defaultLocale], variants[SHARED])

    for (const locale of this.i18n.locales) {
      const data = withFallback(variants[locale], fallback)
      if (data === undefined) {
        this.contexts[locale].removeStatic(name)
      } else {
        this.contexts[locale].addStatic(name, data)
      }
    }
  }

  addDynamic (fullName, data) {
    this.loadDynamic(fullName, () => data)
  }

  // Dynamic data extends static data of its language through the prototype, and
  // an object has only one, so every language loads its own copy of the module
  loadDynamic (fullName, load) {
    const { name, locale } = this.i18n.parseName(fullName)
    setVariant(this.dynamicSources, name, locale, load)
    this.updateDynamic(name)
  }

  removeDynamic (fullName) {
    const { name, locale } = this.i18n.parseName(fullName)
    setVariant(this.dynamicSources, name, locale, undefined)
    this.updateDynamic(name)
  }

  updateDynamic (name) {
    const variants = this.dynamicSources.get(name)

    for (const locale of this.i18n.locales) {
      const load = variants[locale] || variants[this.i18n.defaultLocale] || variants[SHARED]
      if (load) {
        this.contexts[locale].addDynamic(name, load())
      } else {
        this.contexts[locale].removeDynamic(name)
      }
    }
  }

  // texts that exist in the default language but not in another one
  missingTranslations () {
    const { locales, defaultLocale } = this.i18n
    const missing = []

    for (const [name, variants] of this.staticSources) {
      // a file without any language suffix needs no translation
      const translated = locales.some((locale) => variants[locale] !== undefined)
      if (!translated) continue

      // Shared texts need no translation next to a file of the default language,
      // but the ones it overrides do: other languages fall back to the override
      const inDefault = variants[defaultLocale]
      const reference = inDefault === undefined ? variants[SHARED] : inDefault

      for (const locale of locales) {
        if (locale === defaultLocale) continue
        for (const key of findMissing(variants[locale], reference, name)) {
          missing.push({ locale, key })
        }
      }
    }

    return missing
  }
}
