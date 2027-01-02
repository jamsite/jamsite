module.exports = function getDefaultHandler (jamsite) {
  const errorsConfig = jamsite.config.errors || {}

  return async function defaultHandler (req, res) {
    const page404 = errorsConfig['404']

    const headers = {
      'Content-Type': 'text/html; charset=utf-8'
    }

    const code = 404
    let content

    if (page404) {
      const page = await jamsite.pageByUrl(jamsite.localizeUrl(page404, req.url))
      if (page) {
        content = page.content
        page.setHeaders(res)
      } else {
        throw new Error('Failed loading 404 error page!')
      }
    } else {
      content = jamsite.notFoundPage(req.url)
    }

    res.writeHead(code, headers)
    res.end(content)
  }
}
