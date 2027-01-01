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
