// Sandbox workaround (Windows + DSH file sandbox).
//
// Vite probes `net use` through child_process.exec() on Windows to detect
// mapped network drives. A spawned child that captures stdout needs a pipe,
// and in this sandboxed environment pipe creation is rejected with EPERM.
// The probe failure itself is harmless for Vite - it falls back to
// fs.realpathSync - but the synchronous throw is not. Swallow it and report
// the error through the callback, which Vite already handles.
//
// Loaded via `node --require ./scripts/exec-shim.cjs` from the npm scripts.
// In a normal (unsandboxed) terminal this file changes nothing.
const cp = require('node:child_process')

const originalExec = cp.exec

cp.exec = function exec(...args) {
  const callback = args[args.length - 1]
  if (typeof callback !== 'function') {
    return originalExec.apply(cp, args)
  }
  try {
    return originalExec.apply(cp, args)
  } catch (error) {
    process.nextTick(() => callback(error, '', ''))
    const noop = () => {}
    return { on: noop, once: noop, kill: noop, stdout: null, stderr: null }
  }
}
