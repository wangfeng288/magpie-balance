#!/usr/bin/env node
/**
 * Build the distributable package without relying on npm's shell quoting:
 * stage the files declared in package.json "files" into a .staging/package/
 * tree, tar it into dist/local-magpie-balance-<version>.tgz, and write a
 * matching .sha256 sidecar.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const dist = join(root, 'dist')
const staging = join(dist, '.staging')
const stagingPkg = join(staging, 'package')

await rm(staging, { recursive: true, force: true })
await mkdir(stagingPkg, { recursive: true })

// package.json is always part of a real package even though it is never listed
// in "files"; npm pack includes it implicitly, so stage it explicitly here.
await cp(join(root, 'package.json'), join(stagingPkg, 'package.json'))

/** Stage one entry from the package.json "files" list. */
async function stageEntry(entry) {
  if (entry.endsWith('/')) {
    const rel = entry.slice(0, -1)
    await cp(join(root, rel), join(stagingPkg, rel), { recursive: true })
    return
  }
  const star = entry.indexOf('*')
  if (star >= 0) {
    const dir = entry.slice(0, star).replace(/\/+$/, '')
    const suffix = entry.slice(star + 1)
    const re = new RegExp('^.*' + suffix.replace(/[.]/g, '\\.') + '$')
    await mkdir(join(stagingPkg, dir), { recursive: true })
    for (const name of await readdir(join(root, dir))) {
      if (re.test(name)) await cp(join(root, dir, name), join(stagingPkg, dir, name))
    }
    return
  }
  await cp(join(root, entry), join(stagingPkg, entry))
}

for (const entry of pkg.files) await stageEntry(entry)

const name = `local-magpie-balance-${pkg.version}.tgz`
const tarball = join(dist, name)
await rm(tarball, { force: true })
execFileSync('tar', ['-czf', tarball, '-C', staging, 'package'], { stdio: 'inherit' })
await rm(staging, { recursive: true, force: true })

// Fail fast if the tarball is missing anything a DSH install needs.
const listing = execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8' }).split(/\r?\n/)
const required = ['package/package.json', 'package/index.js', 'package/client.js', 'package/lib/summary.js', 'package/locale/en.json']
const missing = required.filter((entry) => !listing.includes(entry))
if (missing.length > 0) throw new Error('tarball is missing: ' + missing.join(', '))

const buf = await readFile(tarball)
const sha = createHash('sha256').update(buf).digest('hex').toUpperCase()
await writeFile(`${tarball}.sha256`, `${sha}\n`)
console.log(`built ${name} (${buf.length} bytes)`)
console.log(`sha256 ${sha}`)
