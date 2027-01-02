<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo.svg" alt="jamsite" height="96">
  </picture>
</h1>

Jamsite - JAMstack framework where static goes dynamic.

## Packages

| Package | Description |
| --- | --- |
| [@jamsite/jamsite](packages/jamsite) | Production server and static export |
| [@jamsite/jamsite-dev](packages/jamsite-dev) | Development mode with live reload |
| [@jamsite/jamsite-cli](packages/jamsite-cli) | The `jamsite` command |

### Plugins

Plugins are optional, so a site installs only the ones it uses.

| Plugin | Description |
| --- | --- |
| [@jamsite/plugin-helmet](packages/plugin-helmet) | Security HTTP headers |
| [@jamsite/plugin-robots-txt](packages/plugin-robots-txt) | `robots.txt` page |
| [@jamsite/plugin-sitemap-xml](packages/plugin-sitemap-xml) | `sitemap.xml` page |
| [@jamsite/plugin-source-wp](packages/plugin-source-wp) | Loads data from the WordPress REST API |
| [@jamsite/plugin-transform-wp](packages/plugin-transform-wp) | Cleans up WordPress data and restores references |

## Usage

Jamsite needs Node.js 20.19+ or 22.12+. The latest LTS release is recommended.

```bash
% npm i -g @jamsite/jamsite-cli
% jamsite new my-site
% cd my-site
% npm install
% jamsite start-dev
```

See [jamsite-cli](packages/jamsite-cli) for all commands and [jamsite](packages/jamsite) for static export.

## Performance

Requests per second on a 4 vCPU Linux VM with Node.js 26, one process unless noted:

```
Hello world, 2 processes  ████████████████████████████████████████ 172k
Page with cache = 60      ███████████████████ 81k
Hello world               ██████████████████ 76k
Small template            ████████████ 50k
27 KB static file         ███████████ 48k
```

See [jamsite](packages/jamsite#performance) for more numbers and how they were measured.

## Development

The packages are npm workspaces, so `npm install` in the repository root links them to each other.

```bash
% npm install
% npm test                             # lint and test everything
% npm test -w packages/jamsite-dev     # test one package
```

## Release

All packages share one version and are released together. On an up to date `master`:

```bash
% npm version patch && git push --follow-tags
```

`npm version` copies the new version into every package, and the pushed tag publishes them from [GitHub Actions](.github/workflows/publish.yml).
