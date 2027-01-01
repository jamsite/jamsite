const { styleText } = require('util')
const { micro } = require('@jamsite/jamsite')

let requestCounter = 0

function time () {
  return styleText('grey', new Date().toLocaleTimeString())
}

// the body is already parsed and cached by micro if the handler has read it
async function logJsonBody (req) {
  if (req.method === 'GET' || req.headers['content-type'] !== 'application/json') {
    return
  }

  try {
    console.dir(await micro.json(req), { depth: null })
  } catch (err) {
    console.log(`JSON body could not be parsed: ${err.message}`)
  }
}

module.exports = function logRequests (handler) {
  return async function logRequest (req, res) {
    const start = Date.now()
    const requestIndex = ++requestCounter
    console.log(`> #${requestIndex} ${styleText('bold', req.method)} ${req.url}\t\t${time()}`)

    res.once('finish', () => {
      const status = styleText('bold', String(res.statusCode))
      console.log(`< #${requestIndex} ${status} [+${Date.now() - start}ms]\t${time()}`)
    })

    const result = await handler(req, res)
    await logJsonBody(req)
    return result
  }
}
