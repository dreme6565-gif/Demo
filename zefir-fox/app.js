'use strict'
const $ = (sel, parent = document) => parent.querySelector(sel),
  all = (sel, parent = document) => Array.from(parent.querySelectorAll(sel))
const { products, telegram, wa, counter, siteBase } = JSON.parse($('#app-data').textContent)
const { root, page, product } = document.body.dataset
const findProduct = (id) => products.find((p) => p.id === id)
const fmt = (n) => Intl.NumberFormat('ru-RU', { useGrouping: 'always' }).format(n) + ' ₽'
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
const savedKey = 'td-zefir-favourites-v1'
const storeGet = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback
  } catch {
    return fallback
  }
}
const storeSet = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
    return true
  } catch {
    return false
  }
}
const metric = (code, id) => {
  if (counter && window.ym && storeGet('td-analytics', false))
    window.ym(counter, 'reachGoal', code, id ? { product: id } : {})
}
function analytics() {
  if (!counter) return
  const banner = document.createElement('section')
  banner.className = 'consent'
  banner.setAttribute('aria-label', 'Разрешение на аналитику')
  banner.innerHTML = `<p>Разрешить Яндекс Метрике считать посещения и переходы к заказу? Сайт работает и без аналитики. <a class="inline" href="${root}privacy/">Подробнее</a></p><button class="btn primary">Разрешить</button><button class="btn secondary">Отказаться</button>`
  document.body.append(banner)
  const key = 'td-analytics'
  banner.hidden = storeGet(key, null) !== null
  $('[data-cookies]').onclick = () => (banner.hidden = false)
  all('button', banner).forEach(
    (el, i) =>
      (el.onclick = () => {
        const before = storeGet(key, false)
        banner.hidden = true
        if (storeSet(key, i === 0) && before !== (i === 0)) location.reload()
      }),
  )
  if (storeGet(key, false) !== true) return
  window.ym = function () {
    ;(window.ym.a = window.ym.a || []).push(arguments)
  }
  window.ym.l = Date.now()
  const sc = document.createElement('script')
  sc.async = true
  sc.src = 'https://mc.yandex.ru/metrika/tag.js'
  document.head.append(sc)
  window.ym(counter, 'init', {
    clickmap: false,
    trackLinks: false,
    webvisor: false,
    accurateTrackBounce: true,
  })
  if (page === 'product') metric('product_view', product)
  if (page === 'catalog') metric('catalog_view')
}
analytics()
let toastTimer
function toast(text) {
  const t = $('.toast')
  t.textContent = text
  t.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove('show'), 2100)
}
function renderFavorites() {
  const list = storeGet(savedKey, [])
  const set = new Set(Array.isArray(list) ? list.filter(findProduct) : [])
  all('[data-fav]').forEach((b) => {
    const on = set.has(b.dataset.fav)
    b.setAttribute('aria-pressed', String(on))
    b.setAttribute(
      'aria-label',
      (on ? 'Убрать из избранного — ' : 'В избранное — ') + findProduct(b.dataset.fav).name,
    )
  })
  const count = $('[data-count]')
  count.hidden = !set.size
  count.textContent = set.size
  if (page === 'saved') {
    $('[data-no-fav]').hidden = !!set.size
    $('[data-saved]').hidden = !set.size
    all('.card').forEach((c) => (c.hidden = !set.has(c.dataset.id)))
  }
  return set
}
renderFavorites()
window.addEventListener('pageshow', renderFavorites)
window.addEventListener('storage', renderFavorites)
all('[data-fav]').forEach(
  (b) =>
    (b.onclick = () => {
      const set = renderFavorites(),
        id = b.dataset.fav,
        remove = set.has(id)
      if (remove) set.delete(id)
      else set.add(id)
      if (storeSet(savedKey, [...set])) {
        renderFavorites()
        toast(remove ? 'Убрано из избранного' : 'Добавлено в избранное')
      } else toast('Браузер запретил сохранение')
    }),
)
const menu = $('#mobile-menu'),
  order = $('#order'),
  menuBtn = $('.menu-open')
menuBtn.onclick = () => {
  menu.showModal()
  menuBtn.setAttribute('aria-expanded', 'true')
}
menu.onclose = () => menuBtn.setAttribute('aria-expanded', 'false')
all('dialog').forEach((d) => {
  $('[data-close]', d).onclick = () => d.close()
  d.addEventListener('click', (ev) => {
    let b = d.getBoundingClientRect()
    if (
      ev.target === d &&
      (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom)
    )
      d.close()
  })
})
let inquiry = '',
  orderId = ''
function openOrder(button) {
  if (menu.open) menu.close()
  const p = findProduct(button.dataset.order)
  orderId = p?.id || (button.hasAttribute('data-variant') ? product : '')
  let msg = 'Здравствуйте, Татьяна! '
  const block = $('.selected', order)
  block.hidden = !p
  if (p) {
    const thumb = $('.order-thumb', block)
    thumb.className = 'order-thumb' + (p.sheet && !p.preview ? ' sheet-window crop-' + p.crop : '')
    $('img', thumb).src =
      root +
      (p.preview || (p.sheet ? 'images/price/' + p.sheet + '.webp' : 'images/catalog/' + p.img + '-sm.webp'))
    $('h3', block).textContent = p.name
    const price = (p.from ? 'от ' : '') + fmt(p.price)
    $('b', block).textContent = price
    msg += `Подскажите, можно ли заказать ${p.name.includes('«') ? p.name : '«' + p.name + '»'} (${price})?`
    msg += ' ' + new URL(p.url, siteBase).href
  } else if (button.dataset.inquiry) {
    msg += `Хочу уточнить детали заказа. Выбранный вариант — ${button.dataset.inquiry}.`
    if (button.hasAttribute('data-variant')) msg += ' ' + $('link[rel=canonical]').href
  } else msg += inquiry || 'Помогите, пожалуйста, подобрать подарок из зефира.'
  $('#message').textContent = msg
  $('[data-copy] span').textContent = 'Скопировать текст'
  for (const [key, url] of [
    ['telegram', telegram],
    ['whatsapp', wa],
  ]) {
    const a = $(`[data-channel="${key}"]`, order)
    if (a && url) {
      const target = new URL(url)
      target.searchParams.set('text', msg)
      a.href = target.href
    }
  }
  order.showModal()
  order.scrollTop = 0
  metric('order_open', orderId)
}
all('[data-order]').forEach((b) => (b.onclick = () => openOrder(b)))
all('[data-channel]').forEach((a) =>
  a.addEventListener('click', () => metric('order_' + a.dataset.channel, order.open ? orderId : product)),
)
$('[data-copy]').onclick = async () => {
  const p = $('#message')
  let ok = false
  try {
    await navigator.clipboard.writeText(p.textContent)
    ok = true
  } catch {
    const range = document.createRange()
    range.selectNodeContents(p)
    const sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
    try {
      ok = document.execCommand('copy')
    } catch {}
    if (ok) sel.removeAllRanges()
  }
  $('[data-copy] span').textContent = ok ? 'Текст скопирован' : 'Текст выделен — скопируйте вручную'
  if (ok) metric('copy_order', orderId)
}
if (matchMedia('(hover: hover) and (min-width: 761px)').matches) {
  for (const alternate of all('[data-hover-src]')) {
    alternate.closest('.image').addEventListener(
      'pointerenter',
      () => {
        alternate.srcset = alternate.dataset.hoverSrcset
        alternate.src = alternate.dataset.hoverSrc
        alternate
          .decode()
          .then(() => alternate.classList.add('ready'))
          .catch(() => {})
      },
      { once: true },
    )
  }
}
if (page === 'catalog') {
  const chips = all('[data-cat]'),
    search = $('input[type=search]'),
    sort = $('#sort'),
    catalog = $('[data-catalog]'),
    list = all('.card', catalog)
  let active = new URLSearchParams(location.search).get('type') || ''
  if (!chips.some((b) => b.dataset.cat === active)) active = ''
  const norm = (t) => t.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim()
  const refresh = () => {
    const q = norm(search.value)
    chips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === active)))
    let count = 0
    let els = [...list]
    if (sort.value) els.sort((a, b) => (a.dataset.price - b.dataset.price) * (sort.value === 'low' ? 1 : -1))
    for (let el of els) {
      const p = findProduct(el.dataset.id)
      el.hidden =
        (!!active && p.category !== active) ||
        !norm([p.name, p.category, p.alt, ...p.tags, el.textContent].join(' ')).includes(q)
      if (!el.hidden) count++
      catalog.append(el)
    }
    $('.empty').hidden = count !== 0
  }
  const choose = (c) => {
    active = c
    let u = new URL(location.href)
    if (c) u.searchParams.set('type', c)
    else u.searchParams.delete('type')
    if (location.protocol !== 'file:') history.replaceState(null, '', u)
    refresh()
  }
  chips.forEach((b) => (b.onclick = () => choose(b.dataset.cat)))
  search.oninput = refresh
  sort.onchange = refresh
  $('[data-reset]').onclick = () => {
    search.value = ''
    sort.value = ''
    choose('')
  }
  refresh()
}
if (page === 'product' && $('.gallery')) {
  const large = $('.main-photo img'),
    largeSource = $('.main-photo source[type="image/avif"]'),
    thumbs = all('[data-pic]'),
    box = $('#lightbox'),
    photo = $('img', box)
  let index = 0
  function show(i) {
    index = (i + thumbs.length) % thumbs.length
    thumbs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === index)))
    const button = thumbs[index]
    const im = $('img', button)
    const fullSrc = button.dataset.fullSrc || im.src
    if (largeSource) {
      if (button.dataset.avifSrcset) largeSource.srcset = button.dataset.avifSrcset
      else largeSource.removeAttribute('srcset')
    }
    large.srcset = button.dataset.fullSrcset || im.srcset
    large.src = fullSrc
    large.alt = im.alt
    if (box.open) {
      photo.src = fullSrc
      photo.alt = im.alt
    }
    $('.position', box).textContent = index + 1 + ' / ' + thumbs.length
  }
  if (thumbs.length === 1) {
    $('.thumbs').hidden = true
    all('.prev,.next,.position', box).forEach((b) => (b.hidden = true))
  }
  thumbs.forEach((b, k) => (b.onclick = () => show(k)))
  $('.main-photo').onclick = () => {
    box.showModal()
    show(index)
  }
  $('.prev', box).onclick = () => show(index - 1)
  $('.next', box).onclick = () => show(index + 1)
  box.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight') show(index + 1)
    if (ev.key === 'ArrowLeft') show(index - 1)
  })
  for (const el of [photo, large]) {
    let startX, startY
    el.addEventListener(
      'touchstart',
      (ev) => {
        startX = ev.touches[0].clientX
        startY = ev.touches[0].clientY
      },
      { passive: true },
    )
    el.addEventListener(
      'touchend',
      (ev) => {
        let dx = ev.changedTouches[0].clientX - startX,
          dy = ev.changedTouches[0].clientY - startY
        if (Math.abs(dx) > 55 && Math.abs(dy) < 45) show(index + (dx < 0 ? 1 : -1))
      },
      { passive: true },
    )
  }
  new IntersectionObserver(([entry]) => $('.sticky-buy').classList.toggle('on', !entry.isIntersecting), {
    rootMargin: '-65px 0px 0px',
  }).observe($('.buy'))
}
if (page === 'picker') {
  const questions = [
    [
      'Кому подарок?',
      [
        ['Маме', 'мама'],
        ['Любимой', 'любимая'],
        ['Коллеге', 'коллега'],
        ['Учителю', 'учителю'],
        ['Ребёнку', 'ребёнок'],
        ['Другому человеку', ''],
      ],
    ],
    [
      'По какому поводу?',
      [
        ['День рождения', 'день-рождения'],
        ['8 Марта', '8-марта'],
        ['Новый год', 'новый-год'],
        ['Просто так', ''],
      ],
    ],
    [
      'Какой бюджет?',
      [
        ['До 1 000 ₽', 1000],
        ['До 2 000 ₽', 2000],
        ['До 3 000 ₽', 3000],
        ['Любой', Infinity],
      ],
    ],
  ]
  let answers = []
  const title = $('.picker h1'),
    options = $('#options'),
    prev = $('#prev'),
    res = $('#results')
  function step(focus = true) {
    const k = answers.length,
      done = k === questions.length
    $('.picker').classList.toggle('done', done)
    options.replaceChildren()
    prev.hidden = !k
    res.hidden = !done
    $('#progress').textContent = done ? 'Ваша подборка' : `Подбор подарка  /  ${k + 1} из 3`
    title.textContent = done ? 'Идеи для вас' : questions[k][0]
    if (!done) {
      inquiry = ''
      for (const option of questions[k][1]) {
        let b = document.createElement('button')
        b.type = 'button'
        b.className = 'btn secondary'
        b.textContent = option[0]
        b.onclick = () => {
          if (!k) metric('picker_start')
          answers.push(option)
          step()
        }
        options.append(b)
      }
    } else {
      const [who, occasion, max] = answers.map((a) => a[1])
      const pool = products.filter((p) => p.price <= max)
      const score = (p) =>
        +!!(who && p.tags.includes(who)) +
        2 * !!(occasion && p.tags.includes(occasion)) -
        (p.category === 'Новый год' && occasion !== 'новый-год' ? 3 : 0)
      const sorted = pool.sort((a, b) => score(b) - score(a)),
        wanted = (who ? 1 : 0) + (occasion ? 2 : 0)
      const matches = sorted.filter((p) => score(p) >= wanted)
      const list = (matches.length ? matches : sorted).slice(0, 4)
      const grid = $('.grid', res)
      all('.card', grid).forEach((el) => (el.hidden = true))
      list.forEach((p) => {
        let el = $(`[data-id="${p.id}"]`, grid)
        el.hidden = false
        grid.append(el)
      })
      $('.lead', res).textContent =
        answers.map((a) => a[0]).join(' · ') +
        (matches.length ? '' : '. Точного совпадения нет. Вот другие варианты в этом бюджете.')
      inquiry =
        'Хочу обсудить подарок. Мои пожелания — ' +
        answers.map((a) => a[0].toLowerCase()).join(', ') +
        '. Что посоветуете?'
      metric('picker_result')
    }
    if (focus) {
      title.focus({ preventScroll: true })
      $('.picker').scrollIntoView({ block: 'start', behavior: motion ? 'smooth' : 'instant' })
    }
  }
  prev.onclick = () => {
    answers.pop()
    step()
  }
  $('[data-again]').onclick = () => {
    answers = []
    step()
  }
  step(false)
}
const scrollState = () => document.body.classList.toggle('scrolled', scrollY > 10)
scrollState()
addEventListener('scroll', scrollState, { passive: true })
if (motion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (let obj of entries)
        if (obj.isIntersecting) {
          obj.target.classList.add('reveal')
          io.unobserve(obj.target)
        }
    },
    { rootMargin: '0px 0px -15px' },
  )
  all('.story,.promo,.steps>div,.journal>a,.faq,.for').forEach((el) => io.observe(el))
}
