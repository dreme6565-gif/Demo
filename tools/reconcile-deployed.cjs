'use strict'
// A narrow, reviewable replay of the HTML edits made directly on the deployed
// demo while the historical generator did not change. Images and runtime
// assets are maintained in public/, and confirmed bouquet data in data/.
// Each affected input and output is checked; this cannot silently discard a
// new change to the original page templates.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const manifest = require('../data/deployed-pages.json')
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

module.exports = function reconcileDeployedPages(out) {
  for (const [file, { fromSha256, toSha256, edits }] of Object.entries(manifest.files)) {
    const target = path.join(out, file)
    const input = fs.readFileSync(target)
    if (sha256(input) !== fromSha256) {
      throw Error('Исходная разметка изменилась: сверить синхронизацию с опубликованной версией (' + file + ')')
    }
    const parts = []
    let cursor = 0
    for (const [offset, index] of edits) {
      const [old, replacement] = manifest.changes[index]
      const bytes = Buffer.from(old)
      if (offset < cursor || !input.subarray(offset, offset + bytes.length).equals(bytes)) {
        throw Error('Не удалось применить историческую правку: ' + file)
      }
      parts.push(input.subarray(cursor, offset), Buffer.from(replacement))
      cursor = offset + bytes.length
    }
    parts.push(input.subarray(cursor))
    const result = Buffer.concat(parts)
    if (sha256(result) !== toSha256) throw Error('Не совпала контрольная сумма: ' + file)
    fs.writeFileSync(target, result)
  }
}
