# jamsite-cli

Jamsite cli - JAMstack framework command line interface.

# Install

jamsite-cli is inteded to be installed globally, but can will work locally as well.

`npm i -g @jamsite/jamsite-cli`

## Usage

Execute `jamsite` or `npx jamsite` inside your jamsite root directory (the one with package.json).

## Commands

```
Usage: jamsite <command> [options]

Commands:
  jamsite start             Start jamsite server in production mode.
  jamsite start-dev         Start jamsite in development mode.
  jamsite new <dir> [tpl]   Generate new site from template.
  jamsite data [path]       Start node repl with jamsite data context
                            or print data at given path.
  jamsite build             Generate static files.
  jamsite build:<command>   Run local build command given by name.

Options:
  -h, --help                Show help
```

### jamsite new

`jamsite new my-site [template]` downloads a starter into `my-site` (which must be empty or missing) and renames its package.

Templates: `hello-world` (default), `empty`, `webpack`, `rollup`, `glitch-com-hello-world`, or any GitHub repository as `owner/repo`. Needs `tar` on the PATH (built into macOS, Linux and Windows 10+).

### jamsite data

`jamsite data` starts a Node REPL with `data` (site data context), `jamsite`, `routes()` and `page(url)`. Top level `await` works, e.g. `await page('/index.html')`.

`jamsite data <path>` prints one value and exits, e.g. `jamsite data users` or `jamsite data settings.name`. Use `jamsite data .` to print everything.

### jamsite build

Runs `scripts.build` commands from `jamsite-config.js`, then renders the site into `dest/` (needs `@jamsite/jamsite` with static export). Exits with code 1 if any page fails to render.
