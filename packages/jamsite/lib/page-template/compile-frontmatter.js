const compileFrontmatterTpl = require('./compile-frontmatter-tpl')
const { isPromise, resolveAll } = require('./maybe-promise')

const emptyFn = () => { return {} }

module.exports = function compileFrontmatter (frontmatter, repeaterKey = null) {
  if (frontmatter === null) return emptyFn

  const compiledFrontmatter = getCompiledFrontmatter(frontmatter)
  let repeater = null

  if (repeaterKey !== null && repeaterKey in compiledFrontmatter) {
    // extract repeater from frontmatter
    repeater = compiledFrontmatter[repeaterKey]
    delete compiledFrontmatter[repeaterKey]

    if (repeater === null) {
      throw new Error('Repeater cannot be null')
    }
  }

  return createCompileFn(compiledFrontmatter, repeater)
}

function getCompiledFrontmatter (frontmatter) {
  const compiled = Array.isArray(frontmatter) ? [] : {}

  for (const key in frontmatter) {
    const value = frontmatter[key]

    if (typeof value === 'string') {
      const compiledValue = compileFrontmatterTpl(value)
      if (typeof compiledValue === 'function') {
        compiled[key] = compiledValue
        continue
      }
    } else if (value !== null && typeof value === 'object') {
      compiled[key] = getCompiledFrontmatter(value)
      continue
    }

    compiled[key] = value
  }
  return compiled
}

function createCompileFn (compiledFrontmatter, repeater) {
  if (repeater === null) {
    return (data, thisContext) =>
      resolveFrontmatter(compiledFrontmatter, data, thisContext)
  }

  return async (data) => {
    const resolvedRepeater = typeof repeater === 'function'
      ? await repeater(data)
      : repeater

    if (typeof resolvedRepeater === 'undefined') {
      // fixme: wtf is here?
      return []
    }

    return Promise.all(
      resolvedRepeater.map(async (thisContext) => {
        const resolved = await resolveFrontmatter(compiledFrontmatter, data, thisContext)
        // save given context withing resolved object
        resolved.$thisContext = thisContext
        return resolved
      })
    )
  }
}

// returns a promise only when one of the values is a promise
function resolveFrontmatter (compiledFrontmatter, data, thisContext) {
  const keys = Object.keys(compiledFrontmatter)
  const values = resolveAll(keys.map((key) => () => {
    const value = compiledFrontmatter[key]

    if (typeof value === 'function') {
      // execute resolver function
      return value(data, thisContext)
    }

    return value !== null && typeof value === 'object'
      // resolve nested object in frontmatter
      ? resolveFrontmatter(value, data, thisContext)
      : value
  }))

  const assemble = (values) => {
    const resolved = Array.isArray(compiledFrontmatter) ? [] : {}
    keys.forEach((key, index) => { resolved[key] = values[index] })
    return resolved
  }

  return isPromise(values) ? values.then(assemble) : assemble(values)
}
