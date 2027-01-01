module.exports = async function commandHelp () {
  console.log(
`Usage: jamsite <command> [options]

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
`
  )
}
