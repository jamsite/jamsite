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
- response status codes and headers from page frontmatter are saved to `dest/_headers.json` so a host or CDN can apply them.

A page that fails to render is reported and the rest of the site is still built. `build()` resolves with `{ dest, pages, publicFiles, skipped, errors }`.

## TODO

- :heavy_check_mark: implement frontmatter rewrite rules handling
- :heavy_check_mark: implement custom destination file path handling
- :heavy_check_mark: impement multifile handling
- :heavy_check_mark: setup test system
- :heavy_check_mark: support for api and file system routing
- :heavy_check_mark: use micro programmatically
- :heavy_check_mark: split jamsite and jamsite-dev
- :heavy_check_mark: pluggable server middleware (gzip, html minification, etc)
- :heavy_check_mark: static templates (dynamic frontmatter, but static page content)
- :heavy_check_mark: support toml for data-static files
- :heavy_check_mark: windows support
- :heavy_check_mark: pluggable core
- :heavy_check_mark: support jamsite-config
- :heavy_check_mark: task runner
- :heavy_check_mark: support .env
- :heavy_check_mark: config: error pages, headers, redirects, rewrite, etc.
- :heavy_check_mark: save generated pages as static files
- i18n concept (locale aware templates, locale aware data)
- :heavy_check_mark: data explorer (`jamsite data` repl)
- fix premature ready event in chokidar

## Performance

Measured on 2027-01-01 with `jamsite start` serving `hello-world.html` from [site-starter-hello-world](https://github.com/jamsite/site-starter-hello-world) in one process (the command from its `test-performance.sh`), Node.js 26.15.1, autocannon 9, on a 4 vCPU Linux VM (Intel Xeon 2.30GHz) with autocannon running on the same machine:

```bash
% autocannon -c 100 -d 40 -p 10 http://127.0.0.1:3000/hello-world.html
Running 40s test @ http://127.0.0.1:3000/hello-world.html
100 connections with 10 pipelining factor


┌─────────┬──────┬──────┬───────┬───────┬──────────┬─────────┬───────┐
│ Stat    │ 2.5% │ 50%  │ 97.5% │ 99%   │ Avg      │ Stdev   │ Max   │
├─────────┼──────┼──────┼───────┼───────┼──────────┼─────────┼───────┤
│ Latency │ 4 ms │ 9 ms │ 22 ms │ 29 ms │ 10.19 ms │ 5.04 ms │ 61 ms │
└─────────┴──────┴──────┴───────┴───────┴──────────┴─────────┴───────┘
┌───────────┬─────────┬─────────┬─────────┬─────────┬──────────┬───────────┬─────────┐
│ Stat      │ 1%      │ 2.5%    │ 50%     │ 97.5%   │ Avg      │ Stdev     │ Min     │
├───────────┼─────────┼─────────┼─────────┼─────────┼──────────┼───────────┼─────────┤
│ Req/Sec   │ 42,175  │ 42,175  │ 92,863  │ 132,479 │ 93,765.6 │ 18,697.51 │ 42,158  │
├───────────┼─────────┼─────────┼─────────┼─────────┼──────────┼───────────┼─────────┤
│ Bytes/Sec │ 13.7 MB │ 13.7 MB │ 30.2 MB │ 43 MB   │ 30.5 MB  │ 6.08 MB   │ 13.7 MB │
└───────────┴─────────┴─────────┴─────────┴─────────┴──────────┴───────────┴─────────┘

Req/Bytes counts sampled once per second.
# of samples: 40

3752k requests in 40.08s, 1.22 GB read
```

Shorter runs on the same machine, in requests per second. Results vary by 10% or more between runs:

| Response | Requests per second |
|---|---|
| 27 KB static file | ~43k |
| Page with 200 links, rendered every time | ~9k |
| The same page with `cache = 60` | ~80k |
