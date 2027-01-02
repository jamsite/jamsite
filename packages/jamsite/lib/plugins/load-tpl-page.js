const path = require('path')
const fs = require('fs')
const conventions = require('../jamsite-conventions')
const PageTemplate = require('../page-template')

const HBS_EXTENSION = '.hbs'

module.exports.onAddFile = filter(addPage)
module.exports.onRemoveFile = filter(removePage)

function filter (fn) {
  return async function (jamsite, filePath) {
    if (!conventions.isTplPage(filePath)) return

    const absFilePath = path.join(jamsite.config.paths.src, filePath)
    const relFilePath = filePath.substr(conventions.names.TPL_PAGE.length + path.sep.length)
    const name = pageNameByFile(relFilePath)
    fn(jamsite, name, relFilePath, absFilePath)
    await jamsite.updateRoutes()
    jamsite.triggerUpdate(filePath)
  }
}

function removePage (jamsite, name) {
  jamsite.removePageTemplate(name)
}

function addPage (jamsite, name, relFilePath, filePath) {
  // about.et.html is the page about.html in another language
  const pageName = jamsite.i18n ? jamsite.i18n.parseName(name).name : name
  const pageTemplate = loadPageTemplate(pageName, relFilePath === name, filePath)
  jamsite.addPageTemplate(name, pageTemplate)
}

function pageNameByFile (relFilePath) {
  if (relFilePath.endsWith(HBS_EXTENSION)) {
    return relFilePath.substr(0, relFilePath.length - HBS_EXTENSION.length)
  }

  return relFilePath
}

function loadPageTemplate (name, noTemplate, filePath) {
  return new Promise((resolve, reject) => {
    fs.readFile(filePath, { encoding: 'utf8' }, (err, data) => {
      if (err) {
        reject(err)
        return
      }

      resolve(new PageTemplate(name, data, noTemplate))
    })
  })
}
