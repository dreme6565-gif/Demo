'use strict'
const fs = require('node:fs'),
  path = require('node:path'),
  { createHash } = require('node:crypto')
process.chdir(__dirname)
const json = (file) => JSON.parse(fs.readFileSync('data/' + file + '.json', 'utf8')),
  site = json('site'),
  copy = json('copy')
const products = json('products').map((p) => ({ ...p, ...copy[p.id], url: 'katalog/' + p.slug + '/' }))
if (
  new Set(products.map((p) => p.slug)).size !== products.length ||
  new Set(products.map((p) => p.id)).size !== products.length
)
  throw Error('Повторяется адрес или код изделия')
for (const p of products) {
  if (
    ![p.slug, p.id, ...p.pics].every((v) => /^[a-z0-9-]+$/.test(v)) ||
    !p.lead ||
    !p.body?.length ||
    !p.pics.length ||
    !Number.isInteger(p.price) ||
    p.price <= 0
  )
    throw Error('Проверьте данные ' + p.id)
  if (p.declaration && !p.declaration.startsWith('https://')) throw Error('Неверная ссылка на декларацию')
}
for (const key of ['vk', 'vkPage', 'telegram', 'maxChat', 'maxChannel', 'whatsapp', 'instagram'])
  if (site[key] && !site[key].startsWith('https://')) throw Error('Укажите ссылку https для ' + key)
const specials = json('price-items')
const moreCopy = json('small-copy')
const priceProducts = specials.map(([id, name, tiers]) => {
  const details = moreCopy[id]
  const photo = id + '-illustration'
  if (
    !/^[a-z0-9-]+$/.test(id) ||
    !details?.lead ||
    !details.body?.length ||
    !['.webp', '-sm.webp', '-thumb.webp', '.avif', '-380.avif', '-600.avif'].every((suffix) =>
      fs.existsSync('public/images/catalog/' + photo + suffix),
    ) ||
    !tiers.length ||
    tiers.some(([label, price]) => !label || !Number.isInteger(price) || price <= 0)
  )
    throw Error('Проверьте позицию прайса ' + id)
  if (details.declaration && !details.declaration.startsWith('https://'))
    throw Error('Неверная ссылка на декларацию')
  return {
    ...details,
    id,
    name,
    pics: [photo],
    tiers,
    price: tiers[0][1],
    from: !!tiers[0][2] || tiers.length > 1,
    url: 'katalog/' + id + '/',
  }
})
const catalog = [...products, ...priceProducts]
if (
  new Set(catalog.map((p) => p.id)).size !== catalog.length ||
  new Set(catalog.map((p) => p.url)).size !== catalog.length
)
  throw Error('Повторяется адрес или код изделия')
const itemById = (id) => {
  const item = catalog.find((p) => p.id === id)
  if (!item) throw Error('Нет изделия ' + id)
  return item
}
const groups = json('groups')
const collections = groups
  .filter((g) => !g.upcoming)
  .map((g) => ({
    ...g,
    url: 'katalog/' + g.slug + '/',
    entries: g.items.map(itemById),
  }))
for (const p of catalog) {
  const group = collections.find((g) => g.items.includes(p.id))
  if (!group || !/^[a-z0-9-]+$/.test(group.slug)) throw Error('Проверьте группу ' + p.id)
  p.group = group
  if (p.tiers?.length > 1) {
    if (
      p.tiers[0][1] !== p.price ||
      p.tiers.some(([label, amount]) => !label || !Number.isInteger(amount) || amount <= 0)
    )
      throw Error('Проверьте цены ' + p.id)
    p.from = true
  }
}
const parentSection = (p) => (p.group.url === p.url ? ['Каталог', 'katalog/'] : [p.group.name, p.group.url])
const routes = [...collections.filter((g) => g.entries[0].url !== g.url), ...catalog].map((g) => g.url)
if (new Set(routes).size !== routes.length) throw Error('Адрес группы совпадает с адресом другой страницы')
const greenhouseSizes = itemById('greenhouse').tiers
const production = process.argv.includes('--production')
if (
  production &&
  (site.verified !== true ||
    !site.seller?.trim() ||
    !site.productionUrl ||
    site.productionUrl === site.demoUrl ||
    catalog.some((p) => !p.ingredients?.trim() || !String(p.weight || '').trim() || !p.shelf?.trim()))
)
  throw Error('Перед индексацией заполните реквизиты, домен и сведения об изделиях. См. README.md.')
const base = new URL(production ? site.productionUrl : site.demoUrl)
if (base.protocol !== 'https:' || !base.href.endsWith('/'))
  throw Error('Для домена нужен https и завершающий слеш')
const out = 'dist',
  map = [],
  dest = (p) => path.join(out, p),
  abs = (p) => new URL(p, base).href
fs.rmSync(out, { force: true, recursive: true })
fs.cpSync('public', out, {
  recursive: true,
  filter: (f) =>
    !/\.(jpg|png)$|\.DS_Store$|fonts\/(fonts\.css|.*-(latin|cyrillic)\.woff2)$|images\/price$/.test(
      f,
    ),
})
let minifier
try {
  minifier = require('esbuild')
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error
  console.warn('Для минификации установите зависимости через pnpm install')
}
const compact = (text, loader) =>
  minifier
    ? minifier.transformSync(text, {
        loader,
        minify: true,
        charset: 'utf8',
        target: 'es2022',
        legalComments: 'inline',
      }).code
    : text
// Canonical deployed stylesheet already includes the self-hosted @font-face rules.
const stylesheet = fs.readFileSync('public/style.css', 'utf8')
fs.writeFileSync(dest('style.css'), stylesheet)
fs.copyFileSync('public/app.js', dest('app.js'))
const revision = (contents) => createHash('sha256').update(contents).digest('hex').slice(0, 10)
const cssRevision = '85b879a91b'
const jsRevision = '225dd61bc9'
// Only the favourites page loads the composer and its styles.
const mixAssets = {}
for (const kind of ['css', 'js']) {
  const file = 'combine.' + kind
  const source = fs.readFileSync('public/' + file, 'utf8')
  const content = kind === 'js' ? source : compact(source, kind)
  fs.writeFileSync(dest(file), content)
  mixAssets[kind] = `@@${file}?v=${kind === 'js' ? '3c98e8827a' : revision(content)}`
}
const e = (s) =>
    String(s ?? '').replace(
      /[<>"'&]/g,
      (c) => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' })[c],
    ),
  js = (s) => JSON.stringify(s).replaceAll('<', '\\u003c')
const money = (v) => new Intl.NumberFormat('ru-RU', { useGrouping: 'always' }).format(v) + ' ₽'
const artInfo = {
  'buket-ili-korobka': [1, 0, 4],
  'kak-vybrat-podarok': [8, 0, 4],
  'podarok-uchitelyu': [5, 3, 7],
}
const articles = fs
  .readdirSync('data/articles')
  .filter((n) => n.endsWith('.md'))
  .map((file) => {
    if (!/^[a-z0-9-]+\.md$/.test(file)) throw Error('Некорректное имя статьи ' + file)
    const slug = file.slice(0, -3),
      [title, ...pars] = fs
        .readFileSync('data/articles/' + file, 'utf8')
        .trim()
        .split(/\n\s*\n/)
    return {
      slug,
      title: title.replace(/^# /, ''),
      pars,
      url: `blog/${slug}/`,
      related: (artInfo[slug] || [0, 1, 2]).map((i) => products[i]),
    }
  })
const occasions = [
  [
    'mame',
    'Для мамы',
    'мама',
    'Выберите её любимые цветы. Пионы можно вручить у двери, а коробочку с розами поставить к утреннему чаю.',
  ],
  [
    'na-den-rozhdeniya',
    'На день рождения',
    'день-рождения',
    'Для торжественного вручения подойдёт высокая «Оранжерея». Если праздник пройдёт за домашним столом, присмотритесь к цветочному ассорти.',
  ],
  [
    'uchitelyu',
    'Учителю',
    'учителю',
    'Небольшую коробочку удобно взять в школу вместе с открыткой. В подборке есть компактные тюльпаны и композиции для стола. Уточните правила школы о подарках.',
  ],
  [
    'lyubimoy',
    'Для любимой',
    'любимая',
    'К маленькой записке подойдут пять роз в нежной бумаге. Для годовщины можно повторить цвета свадебного букета.',
  ],
  [
    '8-marta',
    'На 8 Марта',
    '8-марта',
    'Персиковые тюльпаны, белые цветы в кашпо или пышные пионы — выберите весеннюю палитру. Возможность изготовления к празднику уточните заранее.',
  ],
  [
    'novyy-god',
    'На Новый год',
    'новый-год',
    'Снеговик, ёлочка или овечка в колпачке могут стать сюрпризом за новогодним столом. Уточните, какие фигурки доступны в этом сезоне.',
  ],
  [
    'kollegam',
    'Коллегам',
    'коллега',
    'Подарки для команды можно подобрать в одном цвете или сделать разными. Напишите количество человек, дату и бюджет на каждый набор.',
  ],
]
const icons = {
  heart:
    'M20.8 4.9a5.5 5.5 0 0 0-7.8 0L12 6l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.3a5.5 5.5 0 0 0 0-7.8Z',
  arr: 'M3 12h18m-7-7 7 7-7 7',
  up: 'M5 19 19 5M6 5h13v13',
  left: 'M21 12H3m7-7-7 7 7 7',
  down: 'm6 9 6 6 6-6',
  menu: 'M2 6h20M2 12h20M2 18h20',
  cross: 'm5 5 14 14M19 5 5 19',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  chat: 'M21 11.6a9 9 0 0 1-9.4 8.7 11 11 0 0 1-4.1-.9l-5 1.5 1.6-4.8A8 8 0 0 1 2.5 11 9 9 0 0 1 12 3a9 9 0 0 1 9 8.6ZM8 10h8m-8 4h5',
  gift: 'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 5-3 10 5Zm0 0C23 8 19-3 14 5Z',
  zoom: 'M17 17l5 5m-3-12A8.5 8.5 0 1 1 2 10a8.5 8.5 0 1 1 17 0ZM6.5 10h8m-4-4v8',
  search: 'm17 17 5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
  copy: 'M8 8h12v13H8zM15 5V2H3v14h2',
  check: 'm4 12 5 5L20 6',
}
const icon = (name, size = 21) =>
  `<svg aria-hidden="true" class="i i-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
const imagePath = (name, variant = '') => '@@images/catalog/' + name + variant
const hasImage = (name, variant) => fs.existsSync('public/images/catalog/' + name + variant)
const fullWidth = (name) => {
  if (name.startsWith('flowers-16-') || name === 'flowers-20' || name === 'roses-mini-5') return 768
  if (name === 'sheep' || name === 'fir-friends') return 1150
  return 1024
}
const webpSet = (name) =>
  `${imagePath(name, '-sm.webp')} 580w, ${imagePath(name, '.webp')} ${fullWidth(name)}w`
const avifSet = (name) =>
  hasImage(name, '.avif')
    ? `${imagePath(name, '-380.avif')} 380w, ${imagePath(name, '-600.avif')} 600w, ${imagePath(name, '.avif')} ${fullWidth(name)}w`
    : ''
const cardSizes = '(max-width:760px) 44vw, (max-width:980px) 30vw, (max-width:1700px) 21vw, 355px'
const largeSizes = '(max-width:760px) 90vw, (max-width:1750px) 48vw, 715px'
const pic = (name, alt, cl = '', fast = false, sizes = cl === 'large' ? largeSizes : cardSizes) => {
  const sources = avifSet(name)
  const img = `<img class="${cl}" src="${imagePath(name, '.webp')}" srcset="${webpSet(name)}" sizes="${sizes}" width="640" height="640" alt="${e(alt)}" ${fast ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`
  return sources
    ? `<picture><source type="image/avif" srcset="${sources}" sizes="${sizes}">${img}</picture>`
    : img
}
const thumb = (name, alt, index) => {
  const source = hasImage(name, '-thumb.webp') ? '-thumb.webp' : '-sm.webp'
  return `<button aria-label="Фото ${index + 1}" aria-pressed="${index === 0}" data-pic="${index}" data-full-src="${imagePath(name, '.webp')}" data-full-srcset="${webpSet(name)}" ${avifSet(name) ? `data-avif-srcset="${avifSet(name)}"` : ''}><img src="${imagePath(name, source)}" width="180" height="180" alt="${e(alt)}" loading="lazy" decoding="async"></button>`
}
const mobileHero = '@@images/peonies-570.avif 570w, @@images/peonies-820.avif 820w'
const desktopHero = '@@images/peonies-1440.avif 1440w, @@images/peonies-1942.avif 1942w'
const heroPreload = [
  ['(max-width:760px)', mobileHero],
  ['not all and (max-width:760px)', desktopHero],
]
  .map(
    ([media, set]) =>
      `<link rel="preload" media="${media}" as="image" type="image/avif" imagesrcset="${set}" imagesizes="100vw" fetchpriority="high">`,
  )
  .join('')
const heroPicture = `<picture class="hero-picture">
  <source type="image/avif" media="(max-width:760px)" srcset="${mobileHero}" sizes="100vw">
  <source media="(max-width:760px)" srcset="@@images/peonies-570.webp 570w, @@images/peonies-820.webp 820w" sizes="100vw">
  <source type="image/avif" srcset="${desktopHero}" sizes="100vw">
  <img class="hero-img" src="@@images/peonies-wide.webp" alt="Букет розовых зефирных пионов в кружевной упаковке с атласной лентой" width="1942" height="809" fetchpriority="high" decoding="async">
</picture><script>
  (() => {
    const picture = document.currentScript.previousElementSibling
    const image = picture.querySelector('img')
    if (!image.decode || (image.complete && image.naturalWidth)) return
    picture.hidden = true
    const show = async () => {
      const source = image.currentSrc
      try {
        await image.decode()
      } catch {
        return
      }
      if (image.currentSrc !== source) return
      picture.hidden = false
      image.removeEventListener('load', show)
    }
    image.addEventListener('load', show)
  })()
</script>`
const brand = `<div class="brand"><a href="@@" aria-label="На главную" class="brand-mark"><img src="@@fox.svg" alt="" width="68" height="68"></a><span><a href="@@">Татьяна Дубровская<small>Зефирная Мастерская</small></a><a href="${e(site.maxChannel)}" class="fox-channel" target="_blank" rel="noopener noreferrer" aria-label="Zefir_Fox — канал в MAX">Zefir_Fox</a></span></div>`
const instagram = site.instagram
  ? `<a href="${e(site.instagram)}" target="_blank" rel="noopener noreferrer">Instagram</a>`
  : ''
const btn = (to, title, kind = 'primary', sym = 'arr') =>
  `<a href="@@${to}" class="btn ${kind}">${title}${sym ? icon(sym) : ''}</a>`
const crumb = (title, up) =>
  `<nav class="crumb" aria-label="Хлебные крошки"><a href="@@">Главная</a>${up ? `<a href="@@${up[1]}">${e(up[0])}</a>` : ''}<span>${e(title)}</span></nav>`
const contactBtn = (title = 'Написать мастеру', cls = 'secondary', key = '') =>
  `<button class="btn ${cls}" data-order="${key}">${key ? '' : icon('chat', 19)}${title}${key ? icon('arr') : ''}</button>`
const fav = (p, cls = '') =>
  `<button type="button" class="round favorite ${cls}" data-fav="${p.id}" aria-pressed="false" aria-label="В избранное — ${e(p.name)}">${icon('heart', 22)}</button>`
const cardPhoto = (p, fast) =>
  pic(p.pics[0], p.alt, '', fast) +
  (p.pics[1]
    ? `<img class="alternate" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-hover-src="${imagePath(p.pics[1], '.webp')}" data-hover-srcset="${webpSet(p.pics[1])}" sizes="${cardSizes}" alt="" aria-hidden="true" width="640" height="640" decoding="async">`
    : '')
const card = (p, fast = false, hidden = false) =>
  `<article ${hidden ? 'hidden ' : ''}class="card" data-id="${p.id}" data-type="${e(p.group.name)}" data-price="${p.price}"><a class="image" href="@@${p.url}" aria-label="${e(p.name)}">${cardPhoto(p, fast)}</a>${fav(p)}<div class="meta">${e(p.size)}</div><h3><a href="@@${p.url}">${e(p.name)}</a></h3><div class="price-row"><b>${p.from ? 'от ' : ''}${money(p.price)}</b>${p.tiers?.length > 1 ? `<a href="@@${p.url}" class="inline">Выбрать ${icon('up', 16)}</a>` : `<button data-order="${p.id}">Заказать${icon('up', 16)}</button>`}</div></article>`
const grid = (ps, attr = '', fast = false) =>
  `<div class="grid" ${attr}>${ps.map((p, i) => card(p, fast && i < 3)).join('')}</div>`
const more = (title, ps) =>
  `<section class="section wrap"><div class="section-head"><h2>${title}</h2><a class="inline" href="@@katalog/">Весь каталог ${icon('arr')}</a></div>${grid(ps)}</section>`
const nav = [
  ['katalog/', 'Каталог'],
  ['o-masterskoi/', 'О мастере'],
  ['kak-zakazat/', 'Доставка'],
  ['blog/', 'Блог'],
  ['kontakty/', 'Контакты'],
]
const links = nav.map(([u, t]) => `<a href="@@${u}">${t}</a>`)
const header = `<a href="#main" class="skip">К содержанию</a><header><div class="wrap bar">${brand}<nav aria-label="Основное меню" class="nav"><div class="drop"><a href="@@katalog/">Каталог ${icon('down', 15)}</a><div class="flyout">${links[0]}${collections.map((g) => `<a href="@@${g.url}">${e(g.name)}</a>`).join('')}<a href="@@podarki/">По поводу</a><a href="@@podbor/">Подобрать подарок</a></div></div>${links.slice(1).join('')}</nav><div class="actions"><a href="@@izbrannoe/" aria-label="Избранное" class="saved">${icon('heart', 25)}<span hidden data-count></span></a>${contactBtn()}<button class="menu-open" aria-label="Открыть меню" aria-controls="mobile-menu" aria-expanded="false">${icon('menu', 25)}</button></div></div></header>`
const close = `<button class="round close" aria-label="Закрыть" data-close>${icon('cross')}</button>`
const mobile = `<dialog id="mobile-menu">${close}${brand}<nav aria-label="Меню телефона">${links.join('')}<a href="@@podarki/">Подарки по поводу</a><a href="@@podbor/">Подобрать подарок</a><a href="@@izbrannoe/">Избранное</a></nav>${contactBtn('Написать мастеру', 'primary')}</dialog>`
const phone = 'tel:' + site.phone.replace(/[^\d+]/g, '')
const channelLinks = (highlight = '') =>
  [
    ['vk', 'ВКонтакте', site.vk],
    ['telegram', 'Telegram', site.telegram],
    ['max', 'MAX', site.maxChat],
    ['whatsapp', 'WhatsApp', site.whatsapp],
    ['phone', 'Позвонить', phone],
  ]
    .filter((x) => x[2])
    .map(
      ([id, t, url]) =>
        `<a target="_blank" rel="noopener noreferrer" data-channel="${id}" class="btn ${id === highlight ? 'primary' : 'secondary'}" href="${e(url)}">${t} ${icon('up', 17)}</a>`,
    )
    .join('') +
  (!site.maxChat
    ? `<a class="btn secondary" target="_blank" rel="noopener noreferrer" href="${e(site.maxChannel)}">Канал MAX ${icon('up', 17)}</a>`
    : '')
const wishes = `<div class="wishes">
  <label class="wish-size">Желаемый размер
    <input data-size placeholder="Например, 20 см" maxlength="60" autocomplete="off">
  </label>
  <label>Оттенки<input data-colours placeholder="Розовый и кремовый" maxlength="80" autocomplete="off"></label>
  <label>Оформление<input data-wrap placeholder="Коробка с лентой" maxlength="100" autocomplete="off"></label>
  <label class="wish-toggle"><input data-card type="checkbox" autocomplete="off">Добавить открытку</label>
  <label class="wish-card" hidden>Текст открытки
    <textarea data-greeting rows="2" maxlength="240" autocomplete="off" placeholder="Напишите пожелание и подпись"></textarea>
  </label>
</div>`
const order = `<dialog id="order" aria-labelledby="order-title">
  <div class="order-heading">${close}<h2 id="order-title">Обсудить заказ</h2></div>
  <div class="order-body">
    <div class="selected" hidden>
      <span class="order-thumb"><img src="@@fox.svg" alt="" width="68" height="68"></span>
      <div><h3></h3><b></b></div>
    </div>
    <p data-occasion hidden></p>
    <p>Каждую композицию я делаю вручную. Пожелания можно указать здесь или обсудить в чате.</p>
    <label class="order-format" hidden><span>Размер</span><select data-format autocomplete="off"></select></label>
    ${wishes}
    <details class="draft"><summary>Сообщение Татьяне</summary><p id="message"></p></details>
    <button class="inline" data-copy>${icon('copy', 17)}<span aria-live="polite">Скопировать текст</span></button>
    <p data-order-tip></p>
    <div class="channels">${channelLinks('telegram')}</div>
    <small>Сообщение отправляете вы. Дату, доставку и итоговую стоимость согласуем в чате.</small>
  </div>
</dialog>`
const footer = `<footer><div class="wrap"><div class="footer-top"><div>${brand}<p>Москва · Отправка по России</p></div><nav>${links.slice(0, 3).join('')}<a href="@@podbor/">Подобрать подарок</a></nav><nav>${links.slice(3).join('')}<a href="@@podarki/">Подарки по поводу</a><a href="@@ceny/">Все цены</a></nav><div><a class="tel" data-channel="phone" href="${phone}">${site.phone}</a><div class="socials"><a href="${site.vkPage}" target="_blank" rel="noopener">ВКонтакте</a><a href="${site.maxChannel}" target="_blank" rel="noopener">Канал MAX</a>${instagram}</div></div></div><div class="fine"><span>© Татьяна Дубровская, 2026</span><a href="@@terms/">Условия заказа</a><a href="@@privacy/">Персональные данные</a>${production && site.metrika ? '<button data-cookies>Настройки аналитики</button>' : ''}</div></div></footer>`
const config = {
  siteBase: base.href,
  sizeGroups: collections.filter((g) => g.sizeChoices).map((g) => g.items),
  occasions: collections.flatMap((g) => (g.themes || []).map(([slug, name, ids]) => ({ slug, name, ids }))),
  products: catalog.map(
    ({
      id,
      name,
      size,
      price,
      pics,
      url,
      category,
      tags,
      from,
      alt,
      tiers,
      group,
      extra,
    }) => ({
      id,
      name,
      size,
      price,
      img: pics[0],
      preview: hasImage(pics[0], '-thumb.webp') ? 'images/catalog/' + pics[0] + '-thumb.webp' : undefined,
      from,
      alt,
      url,
      category,
      group: group.name,
      extra,
      tiers,
      tags,
    }),
  ),
  counter: production && site.metrika,
  telegram: site.telegram,
  wa: site.whatsapp,
}
const schema = (obj) =>
  `<script type="application/ld+json">${js({ '@context': 'https://schema.org', ...obj })}</script>`
const org = {
  '@type': 'Organization',
  name: site.name,
  url: base.href,
  logo: abs('fox.svg'),
  telephone: site.phone,
  alternateName: 'Zefir_Fox',
  sameAs: [site.vkPage, site.maxChannel, site.telegram, site.instagram].filter(Boolean),
}
function page(url, title, description, content, options = {}) {
  let depth = url.split('/').length - 1,
    root = url === '404.html' && production ? base.pathname : depth ? '../'.repeat(depth) : './',
    address = abs(url),
    hidden = options.hidden || !production,
    share = abs('images/' + (options.photo ? 'catalog/' + options.photo : 'peonies-wide') + '.webp')
  const trail = [['Главная', ''], ...(options.up ? [options.up] : []), [options.crumb || title, url]]
  const crumbs = url
    ? schema({
        '@type': 'BreadcrumbList',
        itemListElement: trail.map(([name, u], i) => ({
          '@type': 'ListItem',
          name,
          position: i + 1,
          item: abs(u),
        })),
      })
    : ''
  let html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${e(title)}</title><meta name="description" content="${e(description)}"><meta name="robots" content="${hidden ? 'noindex, nofollow' : 'index, follow'}"><meta name="theme-color" content="#fffbf7"><link rel="canonical" href="${address}"><link rel="icon" href="@@fox.svg" type="image/svg+xml"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:type" content="${options.article ? 'article' : 'website'}"><meta property="og:url" content="${address}"><meta property="og:image" content="${share}">${production && site.webmaster ? `<meta name="yandex-verification" content="${e(site.webmaster)}">` : ''}
<link rel="preload" href="@@fonts/cormorant-ru.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="@@fonts/manrope-ru.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="@@style.css?v=${cssRevision}">${options.page === 'saved' ? `<link rel="stylesheet" href="${mixAssets.css}">` : ''}${url ? '' : heroPreload}${schema(org)}${crumbs}${options.schema ? schema(options.schema) : ''}</head><body data-root="@@" data-page="${options.page || ''}" data-product="${options.product || ''}">${header}<main id="main">${content}</main>${footer}${mobile}${order}<div class="toast" role="status"></div><script type="application/json" id="app-data">${js(config)}</script><script defer src="@@app.js?v=${jsRevision}"></script>${options.page === 'saved' ? `<script defer src="${mixAssets.js}"></script>` : ''}</body></html>`
  let file = dest(url.endsWith('.html') ? url : url + 'index.html')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, html.replaceAll('@@', root))
  if (!options.hidden) map.push(address)
}

const aboutCopy =
  'В каталоге — примеры моих работ. Если понравилась форма одного букета и цвет другого, пришлите обе фотографии. Обсудим, как их объединить, или создадим совершенно новую композицию именно для вас.'
const about = `<section class="wrap story section"><div class="arch">${pic('peonies-2', 'Пионы из зефира и зелёные бутоны крупным планом', 'large')}</div><div><span class="over">О мастере</span><h2>Меня зовут <em>Татьяна</em></h2><p>Я делаю зефирные цветы в Москве. Собираю пионы, розы и тюльпаны лепесток за лепестком, вручную, без форм.</p><p>${aboutCopy}</p>${btn('o-masterskoi/', 'О мастерской', 'secondary')}</div></section>`
const pickPromo = `<section class="promo"><div class="wrap"><div><span class="over">Подбор подарка</span><h2>Идеи <em>для подарка</em></h2><p>Выберите повод и бюджет, чтобы посмотреть подходящие работы.</p>${btn('podbor/', 'Подобрать подарок')}</div>${pic('tulips-mini', 'Персиковые и голубые тюльпаны в двух коробочках', 'large', false, '(max-width:760px) 100vw, 49vw')}</div></section>`
const steps = `<section class="wrap section"><div class="section-head"><h2>Как заказать</h2><a href="@@kak-zakazat/" class="inline">Доставка и оплата ${icon('arr')}</a></div><div class="steps">${[
  ['Выберите подарок', 'Посмотрите каталог или подберите подарок по поводу и бюджету.'],
  [
    'Напишите мне',
    'Нажмите «Заказать». Укажите дату, город и пожелания по цвету. Лучше написать за 2–3 дня.',
  ],
  [
    'Согласуем детали',
    'Обсудим состав, оформление и доставку. До оплаты вы будете знать итоговую стоимость.',
  ],
]
  .map(([t, d], i) => `<div><span>0${i + 1}</span><h3>${t}</h3><p>${d}</p></div>`)
  .join('')}</div></section>`

const ribbon = (id) =>
  `<svg class="ribbon" viewBox="0 0 540 175" fill="none" aria-hidden="true"><defs><linearGradient id="silk-${id}" x1="0" x2="1" y1="0" y2=".3"><stop stop-color="#f8e9df"/><stop offset=".23" stop-color="#c57876"/><stop offset=".47" stop-color="#f8dcd4"/><stop offset=".64" stop-color="#cb8486"/><stop offset=".85" stop-color="#f2cac1"/><stop offset="1" stop-color="#fff5ec"/></linearGradient></defs><path pathLength="1" d="M-30 20C105 4 120 175 288 121C427 76 274 -20 246 61C218 144 413 136 511 72" stroke="url(#silk-${id})" stroke-width="8"/><path pathLength="1" d="M-30 17C105 1 120 172 288 118C427 73 274 -23 246 58C218 141 413 133 511 69" stroke="#fff9f3" stroke-width="1.5"/></svg>`

const faqEntries = [
  [
    'Можно ли заказать на сегодня?',
    'Напишите мне или позвоните. Я подскажу, какие подарки можно забрать или получить сегодня. Для индивидуального заказа лучше обратиться за 2–3 дня.',
  ],
  [
    'Получится точно как на фото?',
    'Фото показывают примеры моих работ. Форму каждого лепестка я создаю вручную, поэтому оттенки и детали могут немного отличаться. Обсудим, что особенно хочется сохранить.',
  ],
  [
    'Сколько хранится зефир?',
    'Срок годности и условия хранения зависят от состава изделия. Перед заказом уточните их для выбранного набора. Если вручение предстоит позже, скажите об этом заранее.',
  ],
  [
    'Можно ли изменить оттенки?',
    'Да, для цветочных композиций можно обсудить палитру. Пришлите фото или опишите любимые цвета получателя.',
  ],
  [
    'Отправляете ли вы в другие города?',
    'Да. Сообщите город и дату вручения, чтобы я проверила, подойдёт ли выбранное изделие для отправки и сколько займёт дорога.',
  ],
]
const disclosure = (t, d) => `<details><summary>${e(t)}</summary><div>${d}</div></details>`
const faq = `<section class="wrap faq section">${ribbon(3)}<h2>Частые вопросы</h2><div>${faqEntries.map(([t, d]) => disclosure(t, `<p>${d}</p>`)).join('')}</div></section>`
const blogGrid = `<div class="journal">${articles.map((a) => `<a href="@@${a.url}">${pic(a.related[0].pics[0], a.related[0].alt)}<h3>${e(a.title)} ${icon('up')}</h3></a>`).join('')}</div>`
const giftReasons = [
  'На день рождения или юбилей',
  'На 8 Марта и День матери',
  'Ко Дню учителя, 1 сентября и выпускному',
  'В подарок маме, бабушке, подруге или коллеге',
  'В благодарность врачу, воспитателю или преподавателю',
  'На свадьбу, девичник или выписку',
  'В подарок на 14 февраля',
  'Мужчине в виде букета или небольшого комплимента',
  'В гости или для приятного сюрприза без повода',
]
const giftPhotos = ['tulips-mini', 'roses-20', 'flowers-16', 'greenhouse'].map(itemById)
const giftStory = `<section id="gift-story" aria-labelledby="gift-head"><div class="wrap section">
<div class="gift-intro"><div><span class="over">Подарки из зефирных цветов</span>
<h2 id="gift-head">Зефирные цветы — <em>подарок, который удивляет</em></h2>
<p>Это не просто букет и не просто сладость. Зефирные цветы ручной работы выглядят как настоящие, дарят яркие эмоции и при этом их можно съесть. Такой подарок не завянет через несколько дней, не будет пылиться на полке и точно запомнится.</p>
<p>Каждая композиция создаётся вручную. Можно выбрать размер, оттенки, оформление и добавить открытку с вашими словами.</p></div>
<div class="gift-album" role="region" aria-label="Примеры подарков" aria-roledescription="Карусель">
<div class="gift-slides">${giftPhotos.map((p, i) => `<a href="@@${p.url}" ${i ? 'hidden' : ''}>${pic(p.pics[0], p.alt, 'large', false, '(max-width:760px) 90vw, 41vw')}<span>${p.name} ${icon('up', 17)}</span></a>`).join('')}</div>
<div class="album-controls" hidden><button class="round" aria-label="Предыдущий подарок">${icon('left')}</button><span aria-live="polite" aria-atomic="true">1 из ${giftPhotos.length}</span><button class="round" aria-label="Следующий подарок">${icon('arr')}</button></div></div></div>
<div class="gift-reasons"><h3>Зефирные цветы подойдут</h3><ul>${giftReasons.map((t) => `<li>${e(t)}</li>`).join('')}</ul></div>
<div class="for">${ribbon(1)}<p><em>Красиво вручить, приятно съесть, невозможно забыть.</em></p>${btn('katalog/', 'Выбрать подарок')}${ribbon(2)}</div></div></section>`
const gifts = `<div class="occasions">${occasions.map(([url, t]) => `<a class="btn secondary" href="@@podarki/${url}/">${t}</a>`).join('')}</div>`
page(
  '',
  'Зефирные букеты в Москве — мастерская Татьяны Дубровской',
  'Съедобные цветы из зефира ручной работы в Москве. Выберите букет или коробку по фото и цене, обсудите цвет и доставку напрямую с Татьяной.',
  `<section class="hero">${heroPicture}<div class="wrap hero-in"><div class="intro"><span class="over">${icon('pin', 17)} Москва <i></i> Доставка по России</span><h1>Цветы, которые<br><em>можно съесть</em></h1><p>Зефирные букеты и сладкие подарки<br class="break"> ручной работы от Татьяны Дубровской</p><div class="hero-actions">${btn('katalog/', 'Смотреть каталог')}<a class="btn secondary" href="#gift-story">${icon('gift', 20)} Идеи подарков</a></div></div><a class="tag" href="@@${products[0].url}"><span>${products[0].name}</span><i></i>${money(products[0].price)} ${icon('up', 17)}</a></div></section>
${more('Витрина подарков', products.slice(0, 4))}${giftStory}${about}${steps}<section class="wrap section"><div class="section-head"><h2>Блог мастерской</h2><a class="inline" href="@@blog/">Все статьи ${icon('arr')}</a></div>${blogGrid}</section>${faq}`,
  { page: 'home' },
)
const top = (title, up, head = title) => `${crumb(title, up)}<h1>${e(head)}</h1>`

const variantOptions = (p) =>
  `<fieldset class="variant-choices" data-choices="${p.id}"><legend>${p.id === 'greenhouse' ? 'Выберите размер' : 'Количество в коробочке'}</legend>${p.tiers.map(([label, price], i) => `<label><input type="radio" name="variant" value="${i}" ${!i ? 'checked' : ''}><span>${e(label)}</span><b>${money(price)}</b></label>`).join('')}</fieldset>`
const variantButtons = ({ id, tiers }) =>
  `<div class="tiers">${tiers.map(([size, price, from]) => `<button data-order="${id}">><span>${e(size)}</span><b>${from ? 'от ' : ''}${money(price)}</b> <span class="tier-cta">Заказать ${icon('chat', 18)}</span></button>`).join('')}</div>`
for (const item of priceProducts) {
  const { id, name, tiers, lead, body, url } = item
  const up = parentSection(item)
  const from = tiers[0][2] || tiers.length > 1 ? 'от ' : ''
  const photo = item.pics[0]
  const caption = id === 'zavitki' ? 'Иллюстрация набора из 6 штук' : 'Иллюстрация по работе мастерской'
  const photoSizes = '(max-width:330px) calc(100vw - 32px), (max-width:760px) 310px, (max-width:1300px) 45vw, 600px'
  const figure = `<figure class="special-photo">${pic(photo, item.alt, '', true, photoSizes)}<figcaption>${caption}</figcaption></figure>`
  const content = `<article class="wrap inside">${crumb(name, up)}<div class="special">${figure}<div><span class="over">Подарки на заказ</span><h1>${e(name)}</h1><p class="lead">${e(lead)}</p><div class="special-order"><h2>${tiers.length > 1 ? 'Варианты и цены' : 'Стоимость'}</h2>${fav({ id, name }, 'outline')}</div>${tiers.length > 1 ? variantOptions(item) + contactBtn('Заказать', 'primary', id) : variantButtons(item)}<p>Дату и оформление можно обсудить с Татьяной в чате.</p>${disclosure('Состав и хранение', `<p>${e(item.ingredients || 'Состав и аллергены выбранного варианта уточните у мастера до заказа. В основе зефира есть яичный белок или альбумин.')}</p>${item.weight ? '<p>' + e(item.weight) + '</p>' : ''}<p>${e(item.shelf || 'Уточните срок годности и условия хранения до заказа.')}</p>${item.declaration ? '<a href="' + e(item.declaration) + '">Сведения о соответствии</a>' : ''}`)}<a class="inline" href="@@kak-zakazat/">Условия доставки ${icon('arr')}</a></div></div><div class="prose product-text"><h2>Об изделии</h2>${body.map((t) => `<p>${e(t)}</p>`).join('')}</div></article>`
  page(
    url,
    `${name} ${from}${money(tiers[0][1])} — Москва`,
    lead,
    content + more('Другие подарки', products.slice(4, 8)),
    {
      page: 'product',
      product: id,
      photo,
      up,
      crumb: name,
      schema: {
        '@type': 'Product',
        name,
        description: lead,
        image: abs('images/catalog/' + photo + '.webp'),
        brand: { '@type': 'Brand', name: site.name },
        ...(!tiers[0][2]
          ? {
              offers: tiers.map(([size, price], i) => ({
                '@type': 'Offer',
                name: size,
                price,
                priceCurrency: 'RUB',
                url: abs(url + (tiers.length > 1 ? '?variant=' + i : '')),
              })),
            }
          : {
              offers: {
                '@type': 'AggregateOffer',
                lowPrice: tiers[0][1],
                priceCurrency: 'RUB',
                url: abs(url),
              },
            }),
      },
    },
  )
}

const filters = `<div class="find"><label>${icon('search', 18)}<input type="search" placeholder="Поиск" aria-label="Поиск по каталогу"></label><select aria-label="Сортировка" id="sort"><option value="">По умолчанию</option><option value="low">Сначала дешевле</option><option value="high">Сначала дороже</option></select></div>`
const empty = `<div class="empty" hidden><h3>Таких изделий пока нет</h3><p>Попробуйте другие условия или обсудите свой вариант с Татьяной.</p><button class="btn secondary" data-reset>Сбросить фильтры</button></div>`
const covers = collections
  .map((g, i) => {
    const cover = itemById(g.cover)
    const min = Math.min(
      ...(g.themes ? g.themes.flatMap((t) => t[2]).map(itemById) : g.entries).map((p) => p.price),
    )
    return `<a class="collection" href="@@${g.url}"><div class="image">${pic(cover.pics[0], cover.alt, '', i < 2, '(max-width:760px) 44vw, (max-width:1150px) 30vw, 18vw')}</div><div class="collection-text"><h2>${e(g.name)}</h2><p>${e(g.caption)}</p><span>от ${money(min)} ${icon('arr', 19)}</span></div></a>`
  })
  .join('')
const upcoming = `<section class="next-collections"><h2>В разработке</h2><ul>${groups
  .filter((g) => g.upcoming)
  .map((g) => `<li>${e(g.name)}</li>`)
  .join('')}</ul></section>`
const legacy = {
  Букеты: 'zefirnye-bukety',
  'В коробках': 'buket-v-korobochke',
  Композиции: 'oranzhereya',
  Наборы: 'mini-komplimenty',
  'Новый год': 'tematicheskie-kompozicii',
}
page(
  'katalog/',
  'Каталог зефирных букетов и подарков с ценами в Москве',
  'Выберите группу подарков из зефира. Букеты, оранжереи, коробочки, мини-комплименты и тематические композиции с ценами и примерами работ.',
  `<section class="wrap inside">${crumb('Каталог')}<div class="catalog-head"><h1>Каталог подарков</h1>${filters}</div>
 <div class="filters"><a class="inline" href="@@ceny/">Все размеры и цены ${icon('arr')}</a><button type="button" class="inline" data-toggle-all aria-expanded="false" aria-controls="all-works">Все изделия ${icon('down', 17)}</button></div>
 <div data-collections data-legacy="${e(JSON.stringify(legacy))}"><div class="collections">${covers}</div>${upcoming}</div>
 <div id="all-works" hidden>${grid(catalog, 'data-catalog')}${empty}</div>
 </section>`,
  {
    page: 'catalog',
    schema: {
      '@type': 'ItemList',
      itemListElement: collections.map((g, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: g.name,
        url: abs(g.url),
      })),
    },
  },
)
for (const g of collections) {
  if (g.entries[0].url === g.url) continue
  const up = ['Каталог', 'katalog/']
  const entries = g.themes ? [...new Set(g.themes.flatMap((t) => t[2]))].map(itemById) : g.entries
  const themeNav = g.themes
    ? `<div class="chips theme-chips" role="group" aria-label="Праздники">${g.themes
        .map(([slug, name, ids, title, description], i) =>
          `<button data-theme="${slug}" data-items="${ids.join(' ')}" data-title="${e(title)}" data-description="${e(description)}" aria-pressed="${!i}">${e(name)}</button>`)
        .join('')}</div>
      <div class="theme-copy" aria-live="polite" aria-atomic="true">
        <h2>${e(g.themes[0][3])}</h2><p>${e(g.themes[0][4])}</p>
        <p class="theme-note" hidden>Мужские букеты пока в разработке.</p>
      </div>`
    : ''
  const groupGrid = g.themes
    ? `<div class="grid" data-themed>${entries.map((p, i) => card(p, i < 2, !g.entries.includes(p))).join('')}</div>`
    : grid(entries, '', true)
  const priceLink = `<a class="inline" href="@@ceny/">Все размеры и цены ${icon('arr', 18)}</a>`
  page(
    g.url,
    g.name + (g.name.startsWith('Зефирные') ? '' : ' из зефира') + ' в Москве — цены и фото',
    g.intro,
    `<section class="wrap inside group-page">${top(g.name, up)}<p class="lead">${e(g.intro)}</p>${themeNav}${groupGrid}<div class="group-back"><a class="inline" href="@@katalog/">${icon('left', 18)} Все группы</a>${priceLink}</div></section>`,
    {
      page: 'collection',
      photo: itemById(g.cover).pics[0],
      up,
      crumb: g.name,
      schema: {
        '@type': 'ItemList',
        itemListElement: entries.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.name,
          url: abs(p.url),
        })),
      },
    },
  )
}

const mixChannels = [
  ['telegram', site.telegram, 'Telegram'],
  ['whatsapp', site.whatsapp, 'WhatsApp'],
  ['vk', site.vk, 'ВКонтакте'],
  ['max', site.maxChat, 'MAX'],
].filter(([, url]) => url)
const mixer = `<dialog id="mix" aria-labelledby="mix-title">
  <div class="mix-heading">
    <span class="over">Индивидуальный заказ</span>${close}
    <h2 tabindex="-1" id="mix-title">Ваш букет</h2>
  </div>
  <div class="mix-body">
    <div data-edit>
      <p class="mix-tip">Выберите хотя бы две работы. Если хотите, отметьте, что взять из каждой.</p>
      <div class="mix-tools" hidden><button type="button" class="inline" data-toggle-choices>Снять выбор со всех работ</button></div>
      <div class="mix-list"></div>
      ${wishes}
      <label class="mix-note">Комментарий <span>необязательно</span>
        <textarea maxlength="180" rows="2" placeholder="Например, хочется пионы в круглой коробке, без ленты" autocomplete="off"></textarea>
      </label>
    </div>
    <div data-preview hidden>
      <button class="inline" type="button" data-edit-again>${icon('left', 17)} Изменить выбор</button>
      <div class="mix-letter"><p id="mix-message" tabindex="0"></p></div>
      <a class="inline" data-view-mix target="_blank" rel="noopener noreferrer">Посмотреть подборку ${icon('up', 17)}</a>
      <p class="mix-tip" data-chat-tip></p>
    </div>
  </div>
  <div class="mix-actions" data-edit-actions>
    <span role="status" data-mix-count></span>
    <button class="btn primary" type="button" data-mix-next>К сообщению ${icon('arr', 18)}</button>
  </div>
  <div class="mix-send" data-send hidden>
    <div class="mix-links">${mixChannels.map(([id, url, label]) => `<a href="${e(url)}" data-messenger="${id}" class="btn ${id === 'telegram' ? 'primary' : 'secondary'}" target="_blank" rel="noopener noreferrer">${label} ${icon('up', 16)}</a>`).join('')}</div>
    <button type="button" class="inline" data-copy-mix>${icon('copy', 17)}<span aria-live="polite">Скопировать текст</span></button>
  </div>
</dialog>`
const combinePrompt = `<div class="mix-prompt" hidden>
  <div><h2>Один букет из разных работ</h2><p data-mix-hint></p></div>
  <button type="button" class="btn primary" aria-haspopup="dialog" aria-controls="mix" data-mix-open>Объединить в один букет ${icon('arr', 18)}</button>
  ${btn('katalog/', 'Выбрать ещё одну работу', 'secondary')}
</div>`
page(
  'izbrannoe/',
  'Избранное и идеи для букета — мастерская Татьяны',
  'Выберите понравившиеся детали нескольких работ, чтобы обсудить с Татьяной индивидуальную композицию из зефира.',
  `<section class="wrap inside favourites">
    ${top('Избранное')}
    <div data-personal>
      <div class="empty" data-no-fav>${icon('heart', 38)}<h2>Здесь появятся любимые работы</h2>
        <p>Нажмите на сердечки в каталоге. Сохраните две работы или больше, чтобы объединить их в один букет и обсудить его с Татьяной.</p>${btn('katalog/', 'Выбрать подарок')}
      </div>
      ${combinePrompt}
      ${grid(catalog, 'hidden data-saved')}
      <a class="inline more-saved" href="@@katalog/" hidden>${icon('left', 18)} Вернуться в каталог</a>
    </div>
    <div data-shared hidden>
      <p class="lead"></p><div class="grid" data-idea-list></div>
      <a class="inline more-saved" href="@@izbrannoe/">Моё избранное ${icon('heart', 17)}</a>
    </div>
    ${mixer}
  </section>`,
  { page: 'saved', hidden: true },
)
const priceDetails = `<p>Для индивидуальной работы можно обсудить оттенки, вид цветов и упаковку. Стоимость изменений согласуем до заказа.</p><a class="inline" href="@@ceny/">Другие размеры и цены ${icon('arr', 17)}</a>`
for (let p of products) {
  const section = parentSection(p),
    product = {
      name: p.name,
      description: p.lead,
      image: p.pics.map((f) => abs('images/catalog/' + f + '.webp')),
      brand: { '@type': 'Brand', name: site.name },
      offers: {
        '@type': 'Offer',
        price: p.price,
        priceCurrency: 'RUB',
        url: abs(p.url),
        ...(p.availability ? { availability: 'https://schema.org/' + p.availability } : {}),
      },
    }
  if (p.tiers)
    product.offers = p.tiers.map(([label, price], i) => ({
      '@type': 'Offer',
      name: label,
      price,
      priceCurrency: 'RUB',
      url: abs(p.url + '?variant=' + i),
    }))
  const details = `<section class="wrap inside detail">${crumb(p.name, section)}<div class="product"><div class="gallery"><button class="main-photo" aria-label="Увеличить фотографию">${pic(p.pics[0], p.alt, 'large', true)}<span>${icon('zoom', 22)}</span></button>${p.id === 'greenhouse' ? '<p class="photo-size">На фото — оранжерея 21 см</p>' : ''}<div class="thumbs">${p.pics.map((n, i) => thumb(n, p.alt + ' — фото ' + (i + 1), i)).join('')}</div></div>
<div class="info"><span class="over">${p.id === 'greenhouse' ? 'Сад в аквакоробочке' : e(p.group.name)}</span><h1>${e(p.name)}</h1>${p.tiers ? variantOptions(p) : `<strong class="big-price">${money(p.price)}</strong>`}<p>${e(p.lead)}</p><ul class="facts">${[
    !p.tiers && p.size,
    p.extra,
    p.weight,
  ]
    .filter(Boolean)
    .map((f) => `<li>${e(f)}</li>`)
    .join(
      '',
    )}</ul><div class="buy">${contactBtn('Заказать', 'primary', p.id)}${fav(p, 'outline')}</div><small>Закажите за 2–3 дня. На сегодня уточните наличие.</small>
${disclosure('Состав и хранение', `<p>${e(p.ingredients || 'Основа зефира — яблочное пюре или свежевыжатый сок, сахар, агар-агар и яичный белок или альбумин. Содержит яйцо.' + (p.id === 'squirrel' ? ' В наборе также есть печенье с начинкой из сгущёнки или белого шоколада.' : ''))}</p><p>${e(p.shelf || 'Уточните точный состав, другие аллергены, срок годности и условия хранения выбранного изделия у мастера до заказа.')}</p>${p.declaration ? `<a href="${e(p.declaration)}">Сведения о соответствии</a>` : ''}`)}
${disclosure(
  'Оформление и варианты',
  priceDetails,
)}${disclosure('Доставка и оплата', `<p>По Москве ориентир — 700 ₽. За МКАД и по России — по тарифам перевозчика. Дату, способ оплаты и общую сумму обсудим в чате.</p><a class="inline" href="@@kak-zakazat/">Узнать подробнее ${icon('arr', 17)}</a>`)}</div></div><div class="prose product-text"><h2>Об изделии</h2>${p.body.map((t) => `<p>${e(t)}</p>`).join('')}<a class="inline" href="@@blog/${p.category === 'Букеты' ? 'buket-ili-korobka' : 'kak-vybrat-podarok'}/">Как выбрать подарок ${icon('arr', 17)}</a></div></section>
<dialog id="lightbox" aria-label="Фотографии изделия">${close}<button class="round prev" aria-label="Предыдущее фото">${icon('left')}</button><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" width="900" height="900" alt="${e(p.alt)}"><button class="round next" aria-label="Следующее фото">${icon('arr')}</button><span class="position"></span></dialog><div class="sticky-buy"><b data-selected-price>${money(p.price)}</b>${contactBtn('Заказать', 'primary', p.id)}</div>`
  let similar = products
    .filter((q) => q !== p)
    .sort(
      (a, b) =>
        Number(b.category === p.category) - Number(a.category === p.category) ||
        Math.abs(a.price - p.price) - Math.abs(b.price - p.price),
    )
    .slice(0, 4)
  page(
    p.url,
    `${p.name} — ${p.from ? 'от ' : ''}${money(p.price)} | Зефирные подарки в Москве`,
    `${p.lead} Цена ${p.from ? 'от ' : ''}${money(p.price)}.`,
    details + more('Ещё идеи для подарка', similar),
    {
      page: 'product',
      product: p.id,
      photo: p.pics[0],
      schema: { '@type': 'Product', ...product },
      crumb: p.name,
      up: section,
    },
  )
}
page(
  'podarki/',
  'Сладкие подарки по поводу — зефирная мастерская в Москве',
  'Что подарить маме, коллеге или любимой? Подборки зефирных цветов к праздникам и дням рождения.',
  `<div class="wrap inside">${top('Подарки по поводу')}${gifts}${grid(products.slice(0, 4))}</div>${pickPromo}`,
)
for (let [slug, t, tag, lead] of occasions) {
  let ps = catalog.filter((p) => p.tags.includes(tag))
  page(
    'podarki/' + slug + '/',
    `${t} — подарки из зефира в Москве`,
    lead,
    `<section class="wrap inside">${top(t, ['Подарки по поводу', 'podarki/'], 'Подарки ' + t.slice(0, 1).toLowerCase() + t.slice(1))}<p class="lead">${lead}</p>${grid(ps, '', true)}${gifts}</section>${pickPromo}`,
    { up: ['Подарки по поводу', 'podarki/'], crumb: t, photo: ps[0].pics[0] },
  )
}
page(
  'podbor/',
  'Подобрать подарок по поводу и бюджету — цветы из зефира',
  'Выберите повод и бюджет для букета, композиции или небольшого зефирного подарка. Сравните цены и напишите мастеру.',
  `<section class="wrap inside">${crumb('Подобрать подарок')}<div class="picker"><div><span class="over" id="progress">Подбор подарка</span><h1 tabindex="-1">По какому поводу?</h1><div id="options"></div><button hidden id="prev" class="inline">${icon('left')} Назад</button><noscript>${btn('katalog/', 'Открыть каталог')}</noscript></div>${pic('tulips-mini', 'Две коробочки тюльпанов', 'large', true)}</div><div id="results" hidden><p aria-live="polite" class="lead"></p>${grid(catalog)}<div class="buttons">${contactBtn('Обсудить свой вариант', 'primary')}<button class="btn secondary" data-again>Подобрать заново</button></div></div></section>`,
  { page: 'picker', photo: 'tulips-mini' },
)

page(
  'blog/',
  'Блог о зефирной флористике — Татьяна Дубровская',
  'Как выбрать съедобные цветы для близких, чем отличаются форматы упаковки и что удобно подарить учителю.',
  `<section class="wrap inside">${top('Блог мастерской')}${blogGrid}</section>${pickPromo}`,
)
for (let a of articles) {
  const up = ['Блог', 'blog/'],
    picture = a.related[0]
  page(
    a.url,
    a.title + ' | Блог мастерской',
    a.pars[0]
      .split('. ')
      .slice(0, 2)
      .join('. ')
      .replace(/[.?]?$/, (m) => m || '.'),
    `<section class="wrap inside">${crumb(a.title, up)}<article class="prose"><span class="over">Блог мастерской</span><h1>${e(a.title)}</h1><p class="lead">${e(a.pars[0])}</p>${pic(picture.pics[0], picture.alt, 'large', true)}${a.pars
      .slice(1)
      .map((s) => (s.startsWith('## ') ? `<h2>${e(s.slice(3))}</h2>` : `<p>${e(s)}</p>`))
      .join('')}<a class="inline" href="@@blog/">${icon('left')} Все статьи</a></article></section>` +
      more('Подарки из каталога', a.related),
    {
      page: 'article',
      article: true,
      photo: picture.pics[0],
      up,
      crumb: a.title,
      schema: {
        '@type': 'Article',
        headline: a.title,
        author: org,
        image: abs('images/catalog/' + picture.pics[0] + '.webp'),
        mainEntityOfPage: abs(a.url),
      },
    },
  )
}
const editorial = (title, body, picId, alt, action) =>
  `<section class="wrap inside">${crumb(title)}<div class="editorial"><div><span class="over">Зефирная мастерская</span><h1>${title}</h1>${body}${action || contactBtn('Написать мастеру', 'primary')}</div>${pic(picId, alt, 'large', true)}</div></section>`
page(
  'o-masterskoi/',
  'О мастере зефирной флористики Татьяне Дубровской',
  'Как Татьяна Дубровская в Москве вручную создаёт цветы из зефира и подбирает оформление под ваш подарок.',
  editorial(
    'О мастерской',
    `<h2>Меня зовут Татьяна Дубровская</h2><p>Я делаю зефирные букеты в Москве. Начинаю с вопроса о том, кому предназначен подарок. Иногда сразу понятно, какие нужны цветы. Иногда у нас есть только два оттенка и фотография любимой чашки.</p><p>Беру кондитерский мешок с насадкой и вывожу каждый лепесток вручную. Даже у двух роз из одной партии по-разному загибаются края. Из готовых цветов собираю букет или укладываю их в коробку.</p><p>${aboutCopy}</p>`,
    'peonies-2',
    'Детали зефирных пионов',
  ) +
    `<section class="wrap review"><h2>Отзывы покупателей</h2><p>Откройте публикацию с отзывами в сообществе мастерской.</p><a class="inline" href="https://vk.ru/wall-237432116_38" target="_blank" rel="noopener">Читать во ВКонтакте ${icon('up')}</a></section>` +
    more('Мои работы', products.slice(0, 4)),
  { photo: 'peonies-2' },
)
page(
  'kak-zakazat/',
  'Доставка зефирных букетов по Москве и России — как заказать',
  'Когда оформить заказ у Татьяны, как выбрать оформление и узнать стоимость доставки по Москве, за МКАД и по России.',
  editorial(
    'Доставка и оплата',
    `<h2>Закажите за 2–3 дня</h2><p>Напишите, что вам понравилось и к какому дню нужен подарок. Если времени мало, уточните, что есть в наличии сегодня.</p><h3>По Москве</h3><p>Ориентир — 700 ₽. Уточните адрес и время доставки до оплаты.</p><h3>За МКАД и по России</h3><p>Стоимость зависит от тарифа перевозчика. Сначала проверим, можно ли отправить выбранную работу в ваш город к нужной дате.</p><h3>Как оплатить</h3><p>Способ оплаты и общую сумму с доставкой обсудим в переписке. Сайт не принимает платежи.</p>`,
    'greenhouse',
    'Упаковка зефирных цветов с атласным бантом',
  ) +
    steps +
    faq,
  { photo: 'greenhouse' },
)
page(
  'kontakty/',
  'Контакты Татьяны Дубровской — заказ зефира в Москве',
  'Телефон и сообщения мастерской. Напишите Татьяне во ВКонтакте или Telegram, посмотрите новые работы в канале MAX.',
  editorial(
    'Контакты',
    `<h2>Давайте обсудим подарок</h2><p>Я в Москве, отправляю заказы и в другие города. Напишите, кому и к какой дате нужен подарок, какие оттенки вам нравятся.</p><a class="tel" href="${phone}" data-channel="phone">${site.phone}</a><div class="channels">${channelLinks()}</div>`,
    'planter',
    'Белые цветы в фигурном кашпо',
    `<a class="inline" href="${site.vkPage}" target="_blank" rel="noopener">Сообщество ВКонтакте ${icon('up')}</a>${instagram ? `<div class="socials">${instagram}</div>` : ''}`,
  ),
  { photo: 'planter' },
)
const priceLine = (id, label, choice = 0) => {
  const p = catalog.find((q) => q.id === id)
  const [, amount, from] = p.tiers?.[choice] || ['', p.price]
  return [label, amount, id, from, choice]
}
const prices = [
  [
    'Зефирные букеты',
    [
      priceLine('roses-mini-5', 'Мини-букет · 5 цветов, примерно 15 см в диаметре'),
      priceLine('peonies', 'Классика · 9 цветов, примерно 18 см в диаметре'),
      priceLine('bolshoy-buket', 'Премиум · от 22 см'),
    ],
  ],
  ['Зефирные оранжереи', greenhouseSizes.map(([n], i) => priceLine('greenhouse', n, i))],
  [
    'Букет в коробочке',
    [
      priceLine('flowers-16', 'Прозрачная крышка · 16 см'),
      priceLine('flowers-20', 'Прозрачная крышка · 20 см'),
      priceLine('roses-20', 'Розы с мишкой · 20 см'),
    ],
  ],
  [
    'Мини-комплименты',
    [
      ...moreTiers('zavitki', 'Завитки'),
      priceLine('bonbonerka', 'Бонбоньерка'),
      priceLine('tulips-mini', 'Тюльпаны мини'),
      priceLine('v-gosti', 'Коробочка «В гости»'),
      priceLine('planter', 'Цветы в кашпо'),
      priceLine('squirrel', 'Белочка с орешками'),
    ],
  ],
  [
    'Тематические композиции',
    [
      priceLine('sheep', 'Овечка под куполом'),
      priceLine('fir', 'Новогодняя ёлочка'),
      priceLine('fir-friends', 'Ёлочка в компании'),
    ],
  ],
]
function moreTiers(id, label) {
  return catalog
    .find((p) => p.id === id)
    .tiers.map(([size], index) => priceLine(id, label + ' · ' + size, index))
}
page(
  'ceny/',
  'Цены на букеты из зефира и сладкие подарки в Москве',
  'Сравните размеры букетов, коробочек, оранжерей и подарочных наборов. Узнайте цену небольших подарков и стоимость большой композиции.',
  `<section class="wrap inside">${crumb('Цены')}<div class="prose prices"><h1>Размеры и цены</h1><p>Стоимость за одно изделие без доставки. Нажмите на интересующий вариант, чтобы посмотреть работу или уточнить детали.</p>${prices
    .map(
      ([t, rows]) =>
        `<h2>${t}</h2>${rows
          .map(([n, v, key, from, choice]) => {
            const p = catalog.find((q) => q.id === key),
              inside = `<span>${e(n)}</span><b>${from ? 'от ' : ''}${money(v)}</b>${icon('up', 17)}`
            return p
              ? `<a href="@@${p.url}${p.tiers?.length > 1 ? '?variant=' + choice : ''}">${inside}</a>`
              : `<button data-order="" data-inquiry="${e(t + ' — ' + n + ', ' + money(v))}">${inside}</button>`
          })
          .join('')}`,
    )
    .join('')}</div></section>`,
)
const legal = (t, ps) =>
  `<section class="wrap inside">${crumb(t)}<div class="prose"><h1>${t}</h1>${!production ? '<p class="notice">Демонстрационная версия. Условия и сведения о продавце уточняются перед запуском.</p>' : ''}${ps.map(([h, p]) => `<h2>${e(h)}</h2><p>${e(p)}</p>`).join('')}<a class="inline" href="@@kontakty/">Связаться с мастерской ${icon('arr')}</a></div></section>`
page(
  'terms/',
  'Условия заказа и получения — зефирная мастерская',
  'Уточнение наличия, согласование оформления, цены и способа получения заказа. Как обратиться в мастерскую.',
  legal('Условия заказа', [
    [
      'Мастерская',
      site.seller ||
        'Татьяна Дубровская, Москва. Для связи с мастером используйте телефон ' +
          site.phone +
          ' или сообщения во ВКонтакте.',
    ],
    [
      'Выбор изделия',
      'Каталог показывает примеры ручной работы. Кнопка «Заказать» открывает способы связи. До оформления уточните у мастера возможность изготовления, количество, ингредиенты и аллергены, срок годности и условия хранения.',
    ],
    [
      'Стоимость и получение',
      'Договоритесь в переписке об оформлении, дате, адресе, полной стоимости с доставкой и способе оплаты. Сохраните подтверждение и чек. Платёжные данные на сайте не запрашиваются.',
    ],
    [
      'Изменение заказа и обращения',
      'Если планы изменились, свяжитесь с мастером как можно раньше. Если обнаружили недостаток, сообщите о нём и укажите дату заказа и способ связи. По возможности приложите фотографию. Права покупателя определяются действующим законодательством РФ.',
    ],
  ]),
)
page(
  'privacy/',
  'Обработка персональных данных — мастерская Татьяны',
  'Какие данные использует каталог, как работает избранное и что происходит при переходе в мессенджер.',
  legal('Персональные данные', [
    [
      'Просмотр каталога',
      'Сайт работает без регистрации и не принимает оплату. Для передачи страницы хостинг может обрабатывать IP-адрес, время обращения и технические данные браузера.',
    ],
    [
      'Избранное',
      'При нажатии на сердечко в вашем браузере сохраняются коды выбранных работ. Снять отметки можно в избранном. Для удаления всех сохранённых кодов можно очистить данные сайта в браузере. В общей ссылке на подборку указаны только выбранные работы и отмеченные детали. Каждый, кто получит ссылку, сможет их увидеть.',
    ],
    [
      'Связь с мастером',
      'При переходе на сторонний сервис применяются его правила обработки данных. Ссылка может содержать подготовленный текст с названием изделия, ценой и адресом страницы. Вы сами отправляете сообщение. Указанные вами пожелания и текст открытки передаются мессенджеру при переходе по ссылке с черновиком. В ссылке на подборку работ этих данных нет. Не указывайте в пожеланиях личные данные.',
    ],
    [
      'Аналитика',
      production && site.metrika
        ? 'Необязательная аналитика включается только после вашего выбора в настройках. Изменить его можно внизу страницы.'
        : 'Счётчики аналитики на этой версии сайта отключены.',
    ],
    [
      'Обращения',
      site.seller ||
        'По вопросам обработки информации обратитесь к Татьяне Дубровской по телефону ' + site.phone + '.',
    ],
  ]),
)
page(
  '404.html',
  'Страница не найдена — зефирная мастерская',
  'Адрес мог измениться. Вернитесь в каталог подарков.',
  `<section class="wrap inside empty"><span class="over">404</span><h1>Страница не найдена</h1>${btn('katalog/', 'Открыть каталог')}</section>`,
  { hidden: true },
)
fs.writeFileSync(
  dest('sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map((a) => `  <url><loc>${e(a)}</loc></url>`).join('\n')}\n</urlset>`,
)
fs.writeFileSync(
  dest('robots.txt'),
  production ? `User-agent: *\nAllow: /\nSitemap: ${abs('sitemap.xml')}\n` : `User-agent: *\nDisallow: /\n`,
)
console.log(
  `${map.length + 2} страниц, ${products.length + specials.length} страниц изделий, публикаций в блоге — ${articles.length}. ${production ? 'Публикация' : 'Демо · noindex'}`,
)

// Demo templates lagged behind seven direct deploy edits. Reconcile them
// before applying new demo changes; the production gate above remains intact.
if (!production) require('./tools/reconcile-deployed.cjs')(out)
require('./tools/information-site.cjs')(out, { production })

// Publishing uses a GitHub Pages compatible meta policy; an offline ZIP
// built with --offline must keep local file:// scripts and images working.
const csp = process.argv.includes('--offline') ? '' :
  `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'none'">`
require('./tools/site-repairs.cjs')(out, { csp })
