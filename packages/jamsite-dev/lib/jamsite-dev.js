const path = require('path')
const { Jamsite } = require('@jamsite/jamsite')
const liveApiHandler = require('./live-api-handler')
const notFoundPage = require('./not-found-page')

const EVENT_UPDATE = 'update'

class JamsiteDev extends Jamsite {
  initConfig (sitePath) {
    const config = super.initConfig(sitePath)
    config.watcher.persistent = true
    return config
  }

  initPlugins () {
    const plugins = super.initPlugins()
    plugins.loadPluginsFromDir(path.join(__dirname, 'plugins'))
    return plugins
  }

  getApiHandler () {
    this.apiHandler = liveApiHandler(this.config.paths, () => super.getApiHandler())
    return this.apiHandler
  }

  reloadApi (filePath) {
    // files found on start are already loaded
    if (this.ready && this.apiHandler && this.apiHandler.reload(filePath)) {
      this.triggerUpdate(filePath)
    }
  }

  notFoundPage (url) {
    return notFoundPage(url, {
      basePath: this.config.basePath,
      pageUrls: this.router.getStaticUrls()
    })
  }

  bindWatcher () {
    const watcher = super.bindWatcher()
      .on('change', (filePath) => this.plugins.callOnAddFile(filePath))
      .on('unlink', (filePath) => this.plugins.callOnRemoveFile(filePath))

    for (const event of ['add', 'change', 'unlink']) {
      watcher.on(event, (filePath) => this.reloadApi(filePath))
    }
  }

  triggerUpdate (filePath) {
    if (this.ready) {
      this.emit(EVENT_UPDATE, filePath)
    }
  }
}

JamsiteDev.EVENT_UPDATE = EVENT_UPDATE

module.exports = JamsiteDev
