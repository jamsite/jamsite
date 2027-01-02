# plugin-helmet

Add security HTTP headers with helmet middleware.

## Install

`npm i @jamsite/plugin-helmet`

## Options

Options are passed directly to helmet module.

See https://github.com/helmetjs/helmet#reference.

These headers can break a working site, so unlike in helmet they are off by
default. Set an option to `true` to send the header with helmet defaults, or to
an object to configure it:

- `contentSecurityPolicy [default:false]`
- `crossOriginOpenerPolicy [default:false]`
- `crossOriginResourcePolicy [default:false]`
