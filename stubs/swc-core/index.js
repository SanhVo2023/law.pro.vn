'use strict'
// Stand-in for @swc/core (see package.json). next-intl/plugin loads @swc/core at require time but
// only calls transform() when message extraction (extract in createNextIntlPlugin) is enabled.
// The real @swc/core 1.16 native addon refuses to load on Cloudflare Workers Builds (its cache
// check rejects every directory because / is owned by another uid). Fail loudly if ever used.
const unsupported = () => { throw new Error('@swc/core is stubbed in this repo: next-intl message extraction is not supported here. Remove the stubs/swc-core override to enable it.') }
module.exports = { version: '1.16.32-stub.0', transform: async () => unsupported(), transformSync: unsupported, parse: async () => unsupported(), parseSync: unsupported }
