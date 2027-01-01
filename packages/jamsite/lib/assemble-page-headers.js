const path = require('path')
const mime = require('mime-types')

const contentTypes = new Map()

module.exports = function assemblePageHeaders (requestPath, options) {
  const headers = []

  if (options && options.headers) {
    Object.assign(headers, options.headers)
    keysToLowerCase(headers)
  }

  ensureContentType(requestPath, headers)
  return headers
}

function ensureContentType (pageName, headers) {
  if (!('content-type' in headers)) {
    const contentType = contentTypeByExt(path.extname(pageName))
    if (contentType) headers['content-type'] = contentType
  }
}

function contentTypeByExt (ext) {
  let contentType = contentTypes.get(ext)
  if (contentType === undefined) {
    contentType = mime.contentType(ext)
    contentTypes.set(ext, contentType)
  }
  return contentType
}

function keysToLowerCase (obj) {
  for (const key in obj) {
    obj[key] = obj[key].toLowerCase()
  }
}
