const { inspect } = require('util')

// includes the stack trace, error cause and custom error properties
module.exports = (err) => inspect(err)
