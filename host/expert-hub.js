// dsh-crew-flow expert-hub host half (node).
//
// This plugin's apply is empty: its sole purpose is to give the Cordis Loader
// a host-side entry for this package so the client-module system scans it and
// discovers the `dsh.client` declaration in package.json. The browser half
// ships through `exports["./client"]` → `./lib/client.js`.
//
// The cordis.patch.yml row for this stub uses the bare package name
// (`dsh-crew-flow`) as its module name, and the package root export "." points
// here — the client-module registry resolves each loader entry name as a
// package, so only a bare-package-name row gets its browser half served.
//
// The browser bundle registers a `sidebar.footer.action` entry — a "专家库"
// button that opens a modal listing the shipped experts. The expert metadata
// is static (embedded in the bundle); no host RPC is needed for the v1 panel.

/** Host plugin name — matches the cordis.patch.yml row id. */
export const name = 'dsh-crew-flow-expert-hub'

/** No host services are consumed; the browser half declares its own `inject`. */
export function apply() {}
