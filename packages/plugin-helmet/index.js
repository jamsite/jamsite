const { default: helmet } = require('helmet')

// These headers can break a working site (inline scripts, cross-origin images,
// popups), so they are only sent when enabled in plugin options
const defaultOptions = {
  contentSecurityPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false
}

module.exports = {
  options: defaultOptions,

  loadMiddleware () {
    const addHeaders = helmet(this.options)

    return (handler) => async (req, res) => {
      await new Promise((resolve, reject) => {
        addHeaders(req, res, (err) => err ? reject(err) : resolve())
      })
      return handler(req, res)
    }
  },

  setOptions (options) {
    this.options = { ...defaultOptions, ...options }
  }
}
