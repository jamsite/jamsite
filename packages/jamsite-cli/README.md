<img src="https://raw.githubusercontent.com/jamsite/jamsite/master/assets/mark.svg" alt="Jamsite logo" width="96" height="96">

# jamsite-cli

Jamsite cli - JAMstack framework command line interface.

## Install

jamsite-cli is intended to be installed globally, but it works locally as well. It needs Node.js 20.19+ or 22.12+.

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
  jamsite build:<name>      Run only the build script with given name.

Options:
  -h, --help                Show help
```

### jamsite new

`jamsite new my-site [template]` downloads a starter into `my-site` (which must be empty or missing) and renames its package.

Templates: `hello-world` (default), `empty`, `webpack`, `rollup`, or any GitHub repository as `owner/repo`. Needs `tar` on the PATH (built into macOS, Linux and Windows 10+).

### jamsite data

`jamsite data` starts a Node REPL with `data` (site data context), `jamsite`, `routes()` and `page(url)`. Top level `await` works, e.g. `await page('/index.html')`.

`jamsite data <path>` prints one value and exits, e.g. `jamsite data users` or `jamsite data settings.name`. Use `jamsite data .` to print everything.

### jamsite build

Runs `scripts.build` commands from `jamsite-config.js`, then renders the site into `dest/` (needs `@jamsite/jamsite` with static export). Exits with code 1 if any page fails to render.

### jamsite build:\<name\>

Runs only one named script from `scripts.build` and skips the static export, e.g. `jamsite build:webpack` with:

```js
// jamsite-config.js
module.exports = {
  scripts: {
    build: {
      webpack: ['npx webpack'],
      rollup: 'npx rollup -c'
    }
  }
}
```

A script is a command string or an array of commands run one after another. Exits with code 1 if the name is unknown or a command fails.
