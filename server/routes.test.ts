import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Which requests reach the worker at all is decided in wrangler.jsonc, not
 * here: once `run_worker_first` lists anything, every path it does not list
 * is answered with the page and never sees `server/index.ts`. Leaving /api
 * off that list cut every table off its Partieserver — "die Leitung steht
 * nicht" on every telephone — while every test of the server still passed.
 */
describe('the routes the worker answers', () => {
  // JSON with comments: the comments go before parsing. Every comment in the
  // file stands on a line of its own, so a whole-line strip is enough.
  const config = JSON.parse(
    // Tests run from the project's root, where the file lives.
    readFileSync(`${process.cwd()}/wrangler.jsonc`, 'utf8')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n'),
  ) as { assets?: { run_worker_first?: boolean | string[] } }
  const first = config.assets?.run_worker_first

  it('include the Partieserver', () => {
    if (first === undefined || first === true) return
    expect(first).toContain('/api/*')
  })

  it('include the built files, so a missing one is a 404 and not the page', () => {
    if (first === true) return
    expect(first).toContain('/assets/*')
  })
})
