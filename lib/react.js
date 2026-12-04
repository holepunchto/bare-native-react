// React reads `process.env.NODE_ENV` when it loads, which must happen before
// anything here runs. It is read the same way here, so that a build that
// replaces it with a literal needs no process global.
try {
  void process.env.NODE_ENV
} catch {
  throw new Error(
    'React needs a process global. Set `globalThis.process = { env: {} }` at the top of your entry, before requiring React, or replace `process.env.NODE_ENV` as the app is built.'
  )
}

exports.Reconciler = require('react-reconciler')
exports.constants = require('react-reconciler/constants')
