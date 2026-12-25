'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const revision = (dir, file) =>
  createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex').slice(0, 10)
const placeholder = 'Например: С днём рождения, мама!'
const groups = /<div class="(channels|mix-links)">([\s\S]*?)<\/div>/
const anchors = /<a\b[^>]*>[\s\S]*?<\/a>/g

function prioritizeVK(container, hideMaxChannel) {
  return container.replace(groups, (group, klass, buttons) => {
    const links = buttons.match(anchors) || []
    const vk = links.find((link) => /data-(?:channel|messenger)="vk"/.test(link))
    const telegram = links.find((link) => /data-(?:channel|messenger)="telegram"/.test(link))
    if (!vk) return group
    const rest = links.filter((link) => link !== vk && link !== telegram &&
      !(hideMaxChannel && /Канал MAX/.test(link)))
    return '<div class="' + klass + '">' +
      vk.replace('class="btn secondary"', 'class="btn primary"') +
      (telegram ? telegram.replace('class="btn primary"', 'class="btn secondary"') : '') +
      rest.join('') + '</div>'
  })
}

function updateMarkup(html, file, csp, revisions) {
  if (csp) html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + csp)
  else html = html.replace(/<link rel="preload"(?=[\s>])[^>]*\bas="font"[^>]*>/g, '')
  html = html.replace(/\b(app\.js|combine\.js|style\.css)\?v=[^"]+/g, (_match, asset) => asset + '?v=' + revisions[asset])
  html = html.replace(/(<textarea data-greeting\b[^>]*placeholder=")[^"]*/g, '$1' + placeholder)
  html = html.replace(/<dialog id="(order|mix)"(?=[\s>])[\s\S]*?<\/dialog>/g, (dialog) =>
    prioritizeVK(dialog, true).replace(/(<p\b[^>]* data-(?:order|chat)-tip)(>)/g, '$1 aria-live="polite"$2'))
  if (file === 'kontakty/index.html') html = html.replace(/<main\b[\s\S]*?<\/main>/, (main) => prioritizeVK(main, false))
  return html
}

module.exports = function applyRepairs(out, { csp = '' } = {}) {
  if (!csp) {
    // Browsers block sibling font files from file:// origins. Embed the same
    // locally shipped fonts for offline use, without changing the web build.
    const stylesheet = path.join(out, 'style.css')
    const css = fs.readFileSync(stylesheet, 'utf8').replace(/url\(fonts\/([\w-]+\.woff2)\)/g, (_match, name) =>
      'url(data:font/woff2;base64,' + fs.readFileSync(path.join(out, 'fonts', name)).toString('base64') + ')')
    fs.writeFileSync(stylesheet, css)
  }
  const revisions = Object.fromEntries(['app.js', 'combine.js', 'style.css'].map((name) => [name, revision(out, name)]))
  for (const file of fs.readdirSync(out, { recursive: true })) {
    if (!file.endsWith('.html')) continue
    const target = path.join(out, file)
    const html = fs.readFileSync(target, 'utf8')
    fs.writeFileSync(target, updateMarkup(html, file.split(path.sep).join('/'), csp, revisions))
  }
}
