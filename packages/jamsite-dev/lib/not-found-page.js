const path = require('path').posix

const escapeHtml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

// turns a url path into a file name that is valid on every system
function toFileName (pathname) {
  let name = pathname
  try {
    name = decodeURIComponent(pathname)
  } catch (e) {
    // not a valid encoding, use it as it is
  }
  // eslint-disable-next-line no-control-regex
  return path.join('/', name.replace(/[<>:"\\|?*\x00-\x1f]/g, '-')).slice(1)
}

function routeCode (pathname) {
  return `---\n[route]\npath = ${JSON.stringify(pathname)}\n---\n`
}

function pageOption (pathname, fileName) {
  const pageName = path.extname(fileName) ? fileName : `${fileName}.html`
  // a page is served at its file name unless it has a route
  const route = `/${pageName}` === pathname ? '' : routeCode(pathname)
  return {
    title: 'A page',
    file: `src/pages/${pageName}.hbs`,
    code: `${route}<!DOCTYPE html>\n<html>\n  <body>\n    <h1>Hello Jamsite</h1>\n  </body>\n</html>`
  }
}

function getOptions (pathname, basePath) {
  const base = basePath.replace(/\/*$/, '/')
  const inBase = pathname.startsWith(base)
  // page paths don't include basePath, api and public files don't support it
  const pagePath = (inBase ? pathname.slice(base.length - 1) : pathname).replace(/\/$/, '/index.html')

  const fileName = toFileName(pathname)
  const extension = path.extname(fileName)
  const options = []

  if (extension && extension !== '.html') {
    options.push({ title: 'A static file', file: `src/public/${fileName}` })
  } else if (inBase) {
    options.push(pageOption(pagePath, toFileName(pagePath)))
  } else {
    options.push({
      title: 'A page',
      text: `Pages of this site start with <code>${escapeHtml(base)}</code>, as set by <code>basePath</code> in <code>jamsite-config.js</code>.`
    })
  }

  if (!extension && /^[\w/-]*$/.test(fileName)) {
    options.push({
      title: 'An API endpoint',
      file: `src/api/${fileName.replace(/(^|\/)$/, '$1index')}.js`,
      code: "module.exports = (req, res) => ({ hello: 'Jamsite' })"
    })
  }
  return options
}

function renderOption ({ title, file, text, code }) {
  return `
    <section>
      <h2>${title}</h2>
      <p>${file ? `Create <code>${escapeHtml(file)}</code>` : text}</p>
      ${code ? `<pre>${escapeHtml(code)}</pre>` : ''}
    </section>`
}

// 404 page of development mode, tells which file to create for the url
module.exports = function notFoundPage (url, { basePath, pageUrls }) {
  const pathname = url.split('?', 1)[0]
  const existingPage = ['.html', '/index.html']
    .map((suffix) => pathname.replace(/\/$/, '') + suffix)
    .find((pageUrl) => pageUrls.includes(pageUrl))

  const intro = existingPage
    ? `Did you mean <a href="${escapeHtml(existingPage)}">${escapeHtml(existingPage)}</a>? To serve it here, change <code>path</code> under <code>[route]</code> at the top of its file.`
    : 'Add it to your site, then reload this page:'

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>404: Not found</title>
  <style>
    :root { color-scheme: light dark; }
    body { max-width: 640px; margin: 0 auto; padding: 48px 20px; font: 16px/1.5 system-ui, sans-serif; }
    h1 { font-size: 24px; overflow-wrap: anywhere; }
    h2 { margin: 32px 0 0; font-size: 18px; }
    p { margin: 8px 0; }
    code, pre { font: 14px/1.5 ui-monospace, Menlo, Consolas, monospace; overflow-wrap: anywhere; }
    pre { margin: 8px 0; padding: 12px 16px; overflow-x: auto; border-radius: 6px; background: #8882; }
    footer { margin-top: 40px; font-size: 14px; opacity: .7; }
  </style>
</head>
<body>
  <main>
    <h1>404: nothing at ${escapeHtml(pathname)}</h1>
    <p>${intro}</p>${existingPage ? '' : getOptions(pathname, basePath).map(renderOption).join('')}
  </main>
  <footer>Only development mode shows this help. Visitors get a plain 404 page, or your own one set with <code>errors: { 404: '/404.html' }</code> in <code>jamsite-config.js</code>.</footer>
</body>
</html>
`
}
