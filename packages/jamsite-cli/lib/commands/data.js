const repl = require('repl')
const requireRel = require('../require-rel')

function getPath (obj, dotPath) {
  return dotPath.split('.').reduce(
    (value, key) => value === undefined || value === null ? undefined : value[key],
    obj
  )
}

// data context is a chain of prototypes (dynamic over static data),
// collect all inherited keys to make it printable
function flatten (data) {
  const result = {}
  for (const key in data) {
    result[key] = data[key]
  }
  return result
}

async function resolveValue (value, data) {
  return typeof value === 'function'
    ? value(data)
    : value
}

module.exports = async function commandData (args = []) {
  const cwd = process.cwd()
  const { Jamsite } = requireRel(cwd, 'node_modules', '@jamsite', 'jamsite')
  const jamsite = new Jamsite(cwd)
  await jamsite.start()

  const data = jamsite.dataContext.data()

  // non-interactive: jamsite data <path>, e.g. jamsite data settings.name
  if (args.length) {
    const value = args[0] === '.'
      ? flatten(data)
      : await resolveValue(getPath(data, args[0]), data)

    console.log(typeof value === 'string'
      ? value
      : JSON.stringify(value, null, 2))
    return
  }

  console.log(`Jamsite data context. Available variables:
  data                 site data (${Object.keys(flatten(data)).join(', ') || 'empty'})
  jamsite              Jamsite instance
  routes()             list of static page urls
  page(url)            render page by url, e.g. await page('/index.html')
`)

  const server = repl.start({ prompt: 'jamsite> ' })
  Object.assign(server.context, {
    data,
    jamsite,
    routes: () => jamsite.router.getStaticUrls(),
    page: async (url) => {
      const page = await jamsite.pageByUrl(url)
      return page === null ? null : page.content
    }
  })
}
