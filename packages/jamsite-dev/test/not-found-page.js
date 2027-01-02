const test = require('ava').default
const notFoundPage = require('../lib/not-found-page')

function render (url, { basePath = '/', pageUrls = [] } = {}) {
  return notFoundPage(url, { basePath, pageUrls })
}

test('suggests a page with a route and an api endpoint', (t) => {
  const html = render('/blog/about?a=1')
  t.true(html.includes('nothing at /blog/about<'))
  t.true(html.includes('<code>src/pages/blog/about.html.hbs</code>'))
  t.true(html.includes('path = &#34;/blog/about&#34;'))
  t.true(html.includes('<code>src/api/blog/about.js</code>'))
})

test('suggests a page without a route when the file name is enough', (t) => {
  for (const [url, file] of [['/', 'index'], ['/about.html', 'about'], ['/blog/', 'blog/index']]) {
    const html = render(url)
    t.true(html.includes(`<code>src/pages/${file}.html.hbs</code>`), url)
    t.false(html.includes('[route]'), url)
  }
  t.true(render('/').includes('<code>src/api/index.js</code>'))
  t.true(render('/blog/').includes('<code>src/api/blog/index.js</code>'))
  t.false(render('/about.html').includes('src/api/'))
})

test('suggests a static file', (t) => {
  const html = render('/css/my%20site.css')
  t.true(html.includes('<code>src/public/css/my site.css</code>'))
  t.false(html.includes('src/pages/'))
})

test('links to a page with a similar url', (t) => {
  t.true(render('/about', { pageUrls: ['/about.html'] }).includes('href="/about.html"'))
  t.true(render('/about/', { pageUrls: ['/about.html'] }).includes('href="/about.html"'))
  t.true(render('/blog', { pageUrls: ['/blog/index.html'] }).includes('href="/blog/index.html"'))
})

test('takes basePath into account', (t) => {
  for (const basePath of ['/docs', '/docs/']) {
    const html = render('/docs/about', { basePath })
    t.true(html.includes('<code>src/pages/about.html.hbs</code>'))
    t.true(html.includes('path = &#34;/about&#34;'))
    t.true(html.includes('<code>src/api/docs/about.js</code>'))
    t.true(render('/about', { basePath }).includes('start with <code>/docs/</code>'))
  }
})

test('escapes the url and keeps files inside of the site', (t) => {
  t.false(render('/<script>').includes('<script>'))
  t.false(render('/%3Cscript%3E').includes('<script>'))
  t.true(render('/%2e%2e%2f%2e%2e/x').includes('<code>src/pages/x.html.hbs</code>'))
  t.true(render('/%E0%A4%A').includes('<code>src/pages/%E0%A4%A.html.hbs</code>'))
})
