import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

fs.mkdirSync('qa-artifacts', { recursive: true })
fs.writeFileSync('qa-artifacts/pwa-updates.mjs', ts.transpileModule(fs.readFileSync('src/lib/pwaUpdates.ts', 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText)
const { checkRegistration, reloadNotice } = await import('../qa-artifacts/pwa-updates.mjs')
class Worker extends EventTarget {
  state = 'installing'
  messages = []
  postMessage(message) { this.messages.push(message) }
  transition(state) { this.state = state; this.dispatchEvent(new Event('statechange')) }
}
let calls = 0
assert.equal(await checkRegistration({ update: async () => { calls++ }, installing: null, waiting: null }), false)
assert.equal(calls, 1)
const worker = new Worker()
const activation = checkRegistration({ update: async () => {}, installing: worker, waiting: null })
await new Promise(resolve => setTimeout(resolve, 0))
let settled = false
activation.then(() => { settled = true })
worker.transition('installed')
await Promise.resolve()
assert.equal(settled, false, 'Do not reload while assets are still installing')
worker.transition('activated')
assert.equal(await activation, true)
const legacy = new Worker()
legacy.state = 'installed'
const legacyActivation = checkRegistration({ update: async () => {}, installing: null, waiting: legacy })
await new Promise(resolve => setTimeout(resolve, 0))
assert.deepEqual(legacy.messages, [{ type: 'SKIP_WAITING' }])
legacy.transition('activated')
assert.equal(await legacyActivation, true)
const failed = new Worker()
const failedActivation = checkRegistration({ update: async () => {}, installing: failed, waiting: null })
const failedAssertion = assert.rejects(failedActivation, /could not be installed/)
await new Promise(resolve => setTimeout(resolve, 0))
failed.transition('redundant')
await failedAssertion
await assert.rejects(checkRegistration({ update: async () => { throw new Error('Offline') } }), /Offline/)
await assert.rejects(checkRegistration({ update: async () => {}, installing: new Worker(), waiting: null }, 5), /longer than expected/)
const now = 10_000_000
const marker = (build = 'old', at = now, reason = 'update') => JSON.stringify({ build, at, reason })
assert.equal(reloadNotice(marker(), 'new', now), 'App updated to latest version')
assert.equal(reloadNotice(marker('new'), 'new', now), null, 'Do not claim an update when the build is unchanged')
assert.equal(reloadNotice(marker('new', now, 'manual'), 'new', now), 'You’re already on the latest version')
assert.equal(reloadNotice(marker('old', now - 120_001), 'new', now), null)
assert.equal(reloadNotice(marker('old', now + 1), 'new', now), null)
assert.equal(reloadNotice('{invalid', 'new', now), null)
assert.equal(reloadNotice(null, 'new', now), null)
assert.equal(reloadNotice('{}', 'new', now), null)
const sw = fs.readFileSync('dist/sw.js', 'utf8')
assert.ok(sw.includes('skipWaiting()'))
assert.ok(sw.includes('clientsClaim()'))
assert.ok(sw.includes('cleanupOutdatedCaches()'))
const manifest = JSON.parse(fs.readFileSync('dist/manifest.webmanifest', 'utf8'))
assert.equal(manifest.shortcuts.length, 1)
assert.equal(manifest.shortcuts[0].url, '/?action=quick-add')
console.log('PASS: update activation waiting, legacy takeover, failures/timeouts, truthful reload notices, generated worker lifecycle, and preserved Add Task shortcut.')
