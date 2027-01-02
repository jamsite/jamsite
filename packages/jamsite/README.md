<img src="https://raw.githubusercontent.com/jamsite/jamsite/master/assets/mark.svg" alt="Jamsite logo" width="96" height="96">

# jamsite

Jamsite - JAMstack framework where static goes dynamic.

## Overview

This package is intended for production use only: jamsite server or static files generation.

See [@jamsite/jamsite-dev](https://www.npmjs.com/package/@jamsite/jamsite-dev) for development mode.

## Usage

Jamsite needs Node.js 20.19+ or 22.12+. The latest LTS release is recommended, it is also the fastest.

Install `jamsite-cli` globally with `npm i -g @jamsite/jamsite-cli`, then create a site from a starter and start it:

```bash
% jamsite new my-site
% cd my-site
% npm install
% jamsite start
```

`jamsite new my-site <template>` accepts other starters (`empty`, `webpack`, `rollup`) or any GitHub repository, see [jamsite-cli](https://github.com/jamsite/jamsite/tree/master/packages/jamsite-cli).

Open url from output in a browser:

`jamsite: Accepting connections on http://127.0.0.1:3000`

## Static files

`jamsite start` keeps files from `src/public/` up to 1 MB in memory (64 MB in total), so a changed file can take up to a second to show up. Set `static: { cache: false }` in `jamsite-config.js` to always read from disk. Development mode never caches.

## Clean urls

With `static: { cleanUrls: true }` in `jamsite-config.js`, `/about` opens `about.html`, for pages as well as for static files. Many static hosts do the same.

## Languages

List the languages of the site in `jamsite-config.js`:

```js
module.exports = {
  url: 'https://example.com',
  i18n: { locales: ['en', 'et'], defaultLocale: 'en' }
}
```

Every `.html` page is now rendered once per language. The default language (the first one, unless `defaultLocale` is set) keeps its urls, others get a prefix: `/about.html` and `/et/about.html`.

Files are translated by adding the language to their name. A file without it is shared by all languages:

```
src/data-static/company.toml      shared
src/data-static/home.en.toml      {{home.title}} in English
src/data-static/home.et.toml      {{home.title}} in Estonian
src/pages/index.html.hbs          one template for both languages
src/pages/about.html.hbs          English, and languages without their own file
src/pages/about.et.html.hbs       Estonian
```

- Texts missing from a translation are taken from the default language, and lists are filled item by item. `jamsite build` still writes the site, but lists every missing text and exits with an error. Texts of a shared file need no translation, unless the default language has its own version of them.
- `src/data-dynamic/` files can be translated the same way. Each language loads its own copy of the file, and a translated file replaces the shared one as a whole.
- Pages other than `.html`, such as `robots.txt` or a feed, are rendered once, unless they have a file for the language (`feed.et.xml.hbs`).
- A page can have a different address in each language: set `path` under `[route]` in its own file, or read it from data, e.g. `path = "{{about.path}}"`.
- When the page in `errors.404` has a translation, urls under `/et/` get that one.

Templates of a multilingual site can use:

| Variable | Value |
| --- | --- |
| `$.locale` | Language of the page, e.g. `et` |
| `$.localePath` | Home page of that language, e.g. `/et/` |
| `$.alternates` | The same page in every language: `locale`, `path`, `url` (with the site `url`) and `current` |

```handlebars
<html lang="{{$.locale}}">
<head>
  {{#each $.alternates}}
  <link rel="alternate" hreflang="{{locale}}" href="{{url}}">
  {{/each}}
</head>
<body>
  {{#each $.alternates}}
  {{#unless current}}<a href="{{path}}" hreflang="{{locale}}">{{locale}}</a>{{/unless}}
  {{/each}}
</body>
```

Pages of a collection are linked as translations when their paths are the same in both languages.

## Page cache

Pages are rendered on every request. A page that is expensive to render and doesn't have to be live can be kept in memory for a number of seconds with `cache` at the top of its frontmatter:

```
---
cache = 60

[data]
title = "Blog"
---
```

Every url, including its query string, is cached separately, up to 64 MB in total. Everyone gets the same copy, so don't use it for pages which differ per visitor. Development mode never caches.

## Multiple processes

Jamsite runs in one process. To use more CPU cores, set the number of processes in `jamsite-config.js`, or `'auto'` for one per core:

```js
module.exports = {
  server: { workers: 2 }
}
```

Every process loads the whole site, so memory use grows with their number. They don't share memory: API routes can't keep state in variables, and each process has its own page cache. A process that crashes is replaced. Development mode always runs in one process.

## Static export

`jamsite build` (or `jamsite.build()` programmatically) renders the site into the `dest/` folder:

- files from `src/public/` are copied first, then every page is rendered on top of them;
- collection pages and rewrites without parameters (e.g. `{{this.id}}/details`) are rendered once per url;
- rewrites with parameters (e.g. `/search/:query`) and `src/api/` need the jamsite server and are reported as skipped;
- the page configured in `errors.404` is also written to `dest/404.html`;
- a [multilingual site](#languages) gets a `404.html` per language, and missing translations are reported;
- response status codes and headers from page frontmatter are saved to `dest/_headers.json` so a host or CDN can apply them.

A page that fails to render is reported and the rest of the site is still built. `build()` resolves with `{ dest, pages, publicFiles, skipped, errors, missingTranslations }`.

## Performance

Requests per second, one process unless noted:

```
Hello world, 2 processes  ████████████████████████████████████████ 172k
Page with cache = 60      ███████████████████ 81k
Hello world               ██████████████████ 76k
Small template            ████████████ 50k
27 KB static file         ███████████ 48k
```

A page with 200 links takes more work to render. [Page cache](#page-cache) and [multiple processes](#multiple-processes) help most there:

```
Rendered every time               ███ 6.7k
Rendered every time, 2 processes  ██████ 12k
With cache = 60                   ████████████████████████████████████████ 81k
```

Static files up to 1 MB are served from memory. A 27 KB file:

```
From disk (up to 0.0.38)  ████ 4.3k
From memory               ████████████████████████████████████████ 48k
```

Measured on 2027-01-01 with Node.js 26.15.1 on a 4 vCPU Linux VM (Intel Xeon 2.30GHz), with autocannon 9 on the same machine: `autocannon -w 2 -c 100 -p 10 -d 3 <url>`. Each number is the median of 3 runs, and runs vary by 10% or more. "Hello world" is `hello-world.html` and "Small template" is `index.html` from [site-starter-hello-world](https://github.com/jamsite/site-starter-hello-world).
