'use strict'
const $ = (sel, parent = document) => parent.querySelector(sel),
  all = (sel, parent = document) => Array.from(parent.querySelectorAll(sel))
const { products, telegram, wa, counter, siteBase, sizeGroups, occasions } = JSON.parse($('#app-data').textContent)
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
  count.closest('a').setAttribute('aria-label', set.size ? `Избранное, работ — ${set.size}` : 'Избранное')
  if (page === 'saved') {
    $('[data-no-fav]').hidden = !!set.size
    $('[data-saved]').hidden = !set.size
    all('[data-saved] .card').forEach((c) => (c.hidden = !set.has(c.dataset.id)))
    document.dispatchEvent(new CustomEvent('favoriteschange', { detail: [...set] }))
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
        toast(
          remove
            ? 'Убрано из избранного'
            : set.size >= 2
              ? 'В избранном можно объединить работы'
              : 'Добавлено в избранное',
        )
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

// Both dialogs use the same fields. Free text belongs only in the chat draft.
function setupWishes(panel) {
  const size = $('[data-size]', panel)
  const colours = $('[data-colours]', panel)
  const wrap = $('[data-wrap]', panel)
  const card = $('[data-card]', panel)
  const greeting = $('[data-greeting]', panel)
  const showCard = () => (greeting.parentElement.hidden = !card.checked)
  card.addEventListener('input', showCard)
  return {
    size,
    reset() {
      for (const field of [size, colours, wrap, greeting]) field.value = ''
      card.checked = false
      showCard()
    },
    text() {
      const line = (label, field) => field.value.trim() && label + ' — ' + field.value.trim()
      const postcard = greeting.value.trim()
        ? 'Текст открытки\n«' + greeting.value.trim() + '»'
        : 'Добавьте, пожалуйста, открытку. Текст пришлю позже.'
      return [
        !size.parentElement.hidden && line('Размер', size),
        line('Оттенки', colours),
        line('Оформление', wrap),
        card.checked && postcard,
      ].filter(Boolean).join('\n')
    },
  }
}
function draftURL(url, message) {
  const target = new URL(url)
  target.searchParams.set('text', message)
  return target.href
}
const maxDraftLength = 4000
const orderWishes = setupWishes(order)
const format = $('[data-format]', order)
const chats = [
  ['telegram', telegram, 'Telegram'],
  ['whatsapp', wa, 'WhatsApp'],
].filter(([, url]) => url)
function orderFormats(item) {
  if (!item) return []
  if (item.tiers?.length > 1)
    return item.tiers.map(([label, price], index) => ({ item, label, price, index }))
  const ids = sizeGroups.find((group) => group.includes(item.id))
  return (ids || [item.id]).map((id) => {
    const p = findProduct(id)
    return { item: p, label: p.tiers?.[0]?.[0] || p.size, price: p.price }
  })
}
function openOrder(button) {
  if (menu.open) menu.close()
  const p = findProduct(button.dataset.order || (button.dataset.inquiry ? '' : product))
  const block = $('.selected', order)
  block.hidden = !p
  orderWishes.reset()
  $('.draft', order).open = false
  const options = orderFormats(p)
  const selectedTier = p?.tiers?.length > 1 && variants?.dataset.choices === p.id
    ? Number($('input:checked', variants).value) : 0
  const initial = options.findIndex((o) => o.item === p && (o.index ?? 0) === selectedTier)
  format.parentElement.hidden = options.length < 2
  $('span', format.parentElement).textContent = p?.id === 'zavitki' ? 'Количество в коробочке' : 'Размер и вариант'
  format.replaceChildren(...options.map(({ item, label, price, index }, i) => {
    const size = label.split(' · ').at(-1)
    if (index != null) return new Option(label + ' — ' + fmt(price), String(i))
    const name = item.name.replace(/^Букет «(.+)»$/, '$1')
    return new Option(name + ' · ' + size, String(i))
  }), new Option('Свой вариант', 'custom'))
  format.selectedIndex = initial
  const occasionSlug = button.closest('[data-themed]')
    ? $('[data-theme][aria-pressed=true]').dataset.theme
    : p?.id === product ? new URLSearchParams(location.search).get('theme') : null
  const occasion = occasions.find((t) => t.slug === occasionSlug && t.ids.includes(p?.id))
  const occasionLine = occasion ? 'Повод — ' + occasion.name : ''
  $('[data-occasion]', order).textContent = occasionLine
  $('[data-occasion]', order).hidden = !occasion
  let choice = options[initial]
  function updateOrder() {
    const custom = format.value === 'custom' || (options.length === 1 && !!orderWishes.size.value.trim())
    orderWishes.size.parentElement.hidden = options.length > 1 && !custom
    orderWishes.size.placeholder =
      p?.id === 'zavitki' ? 'Например, 10 штук' : p && !custom ? 'Как в примере' : 'Например, 20 см'
    // A custom size keeps the last selected design as the reference.
    if (!custom) choice = options[format.selectedIndex]
    const item = choice?.item
    orderId = item?.id || ''
    let request, link = ''
    if (item) {
      const { label, price, index } = choice
      const amount = fmt(price)
      const photo = root + (item.preview || 'images/catalog/' + item.img + '-sm.webp')
      const img = $('.order-thumb img', block)
      if (img.getAttribute('src') !== photo) img.src = photo
      $('h3', block).textContent = item.name
      $('b', block).textContent = custom ? 'Стоимость уточним' : amount
      request = custom
        ? `Хочу заказать похожую работу в другом размере. Сколько это будет стоить?\nЗа основу — ${item.name}`
        : `Можно заказать такую работу?\n${item.name} · ${label} · ${amount}`
      const url = new URL(item.url, siteBase)
      if (index != null && !custom) url.searchParams.set('variant', index)
      if (location.protocol !== 'file:') link = url.href
    } else {
      request = button.dataset.inquiry
        ? `Хочу уточнить детали заказа. Выбранный вариант — ${button.dataset.inquiry}.`
        : inquiry || 'Помогите, пожалуйста, подобрать подарок из зефира.'
    }
    const msg = ['Здравствуйте, Татьяна! ' + request, occasionLine, orderWishes.text(), link]
      .filter(Boolean)
      .join('\n')
    $('#message').textContent = msg
    $('[data-copy] span', order).textContent = 'Скопировать текст'
    const canPrefill = chats.length && chats.every(([, url]) => draftURL(url, msg).length <= maxDraftLength)
    for (const [key, url] of chats)
      $(`[data-channel="${key}"]`, order).href = canPrefill ? draftURL(url, msg) : url
    $('[data-order-tip]', order).textContent = canPrefill
      ? 'В ' + chats.map(([, , name]) => name).join(' и ') + ' откроется черновик. Для других чатов скопируйте текст.'
      : 'Скопируйте сообщение и вставьте его в чат с Татьяной.'
  }
  order.oninput = updateOrder
  updateOrder()
  order.showModal()
  $('.order-body', order).scrollTop = 0
  metric('order_open', orderId)
}

all('[data-order]').forEach((b) => (b.onclick = () => openOrder(b)))
all('[data-channel]').forEach((a) =>
  a.addEventListener('click', () => metric('order_' + a.dataset.channel, order.open ? orderId : product)),
)
async function copyDraft(p, label, key) {
  let ok = false
  try {
    await navigator.clipboard.writeText(p.textContent)
    ok = true
  } catch {
    const preview = p.closest('details')
    if (preview) preview.open = true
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
  label.textContent = ok ? 'Текст скопирован' : 'Текст выделен — скопируйте вручную'
  if (ok) metric('copy_order', key)
}
$('[data-copy]').onclick = () => copyDraft($('#message'), $('[data-copy] span'), orderId)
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
  const search = $('input[type=search]'),
    sort = $('#sort'),
    groups = $('[data-collections]'),
    results = $('#all-works'),
    toggle = $('[data-toggle-all]'),
    catalog = $('[data-catalog]'),
    list = all('.card', catalog)
  const legacy = JSON.parse(groups.dataset.legacy)
  const prior = new URLSearchParams(location.search).get('type')
  if (Object.hasOwn(legacy, prior) && location.protocol !== 'file:') location.replace(legacy[prior] + '/')
  const norm = (t) =>
    t.toLocaleLowerCase('ru').replaceAll('ё', 'е').replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').trim()
  let expanded = false
  const refresh = () => {
    const q = norm(search.value)
    const showing = Boolean(expanded || q || sort.value)
    results.hidden = !showing
    groups.hidden = showing
    toggle.setAttribute('aria-expanded', String(showing))
    toggle.firstChild.textContent = showing ? 'К группам ' : 'Все изделия '
    if (!showing) return
    let count = 0
    const els = [...list]
    if (sort.value) els.sort((a, b) => (a.dataset.price - b.dataset.price) * (sort.value === 'low' ? 1 : -1))
    for (const el of els) {
      const p = findProduct(el.dataset.id)
      const haystack = norm(
        [
          p.name,
          p.category,
          p.group,
          p.alt,
          p.extra,
          p.price,
          ...p.tags,
          el.textContent,
          ...(p.tiers || []).flat(),
        ].join(' '),
      )
      el.hidden = !q.split(' ').every((word) => haystack.includes(word))
      if (!el.hidden) count++
      catalog.append(el)
    }
    $('.empty', results).hidden = count !== 0
  }
  const reset = () => {
    search.value = ''
    sort.value = ''
    expanded = false
    refresh()
  }
  toggle.onclick = () => {
    if (!results.hidden) reset()
    else {
      expanded = true
      refresh()
    }
  }
  search.oninput = refresh
  sort.onchange = refresh
  $('[data-reset]').onclick = reset
  addEventListener('pageshow', refresh)
  refresh()
}
if ($('[data-themed]')) {
  const choices = all('[data-theme]'),
    grid = $('[data-themed]')
  const choose = (button) => {
    const ids = button.dataset.items.split(' ')
    choices.forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
    for (const c of all('.card', grid)) c.hidden = !ids.includes(c.dataset.id)
    for (const id of ids) {
      const card = $(`[data-id="${id}"]`, grid)
      for (const a of all('a', card)) {
        const url = new URL(a.href)
        url.searchParams.set('theme', button.dataset.theme)
        a.href = url.href
      }
      grid.append(card)
    }
    $('.theme-copy h2').textContent = button.dataset.title
    $('.theme-copy p').textContent = button.dataset.description
    $('.theme-note').hidden = button.dataset.theme !== '23-fevralya'
  }
  for (const button of choices)
    button.onclick = () => {
      choose(button)
      const u = new URL(location.href)
      u.searchParams.set('theme', button.dataset.theme)
      if (u.protocol !== 'file:') history.replaceState(null, '', u)
    }
  const slug = new URLSearchParams(location.search).get('theme')
  choose(choices.find((b) => b.dataset.theme === slug) || choices[0])
}
const variants = $('[data-choices]')
if (variants) {
  const item = findProduct(variants.dataset.choices)
  const radios = all('input', variants)
  const updateVariant = (radio, save) => {
    radio.checked = true
    const price = $('[data-selected-price]')
    if (price) price.textContent = fmt(item.tiers[radio.value][1])
    if (save && location.protocol !== 'file:') {
      const u = new URL(location.href)
      u.searchParams.set('variant', radio.value)
      history.replaceState(null, '', u)
    }
  }
  const initial = new URLSearchParams(location.search).get('variant')
  updateVariant(radios.find((r) => r.value === initial) || radios[0], false)
  for (const radio of radios) radio.onchange = () => updateVariant(radio, true)
}
const album = $('.gift-album')
if (album) {
  const photos = all('.gift-slides a', album),
    controls = $('.album-controls', album),
    [previous, next] = all('button', controls)
  controls.hidden = false
  let current = 0
  const shift = (step) => {
    photos[current].hidden = true
    current = (current + step + photos.length) % photos.length
    photos[current].hidden = false
    $('span', controls).textContent = `${current + 1} из ${photos.length}`
  }
  previous.onclick = () => shift(-1)
  next.onclick = () => shift(1)
  album.onkeydown = (ev) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return
    const link = ev.target.closest('a')
    ev.preventDefault()
    shift(ev.key === 'ArrowRight' ? 1 : -1)
    if (link) photos[current].focus({ preventScroll: true })
  }
  let x, y
  album.addEventListener(
    'touchstart',
    (ev) => {
      x = ev.touches[0].clientX
      y = ev.touches[0].clientY
    },
    { passive: true },
  )
  album.addEventListener(
    'touchend',
    (ev) => {
      const dx = ev.changedTouches[0].clientX - x,
        dy = ev.changedTouches[0].clientY - y
      if (Math.abs(dx) > 50 && Math.abs(dy) < 40) shift(dx < 0 ? 1 : -1)
    },
    { passive: true },
  )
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
      'По какому поводу?',
      [
        ['День рождения', 'день-рождения'],
        ['8 Марта', '8-марта'],
        ['Новый год', 'новый-год'],
        ['День учителя', 'учителю'],
        ['14 февраля', 'любимая'],
        ['Другой повод или просто так', ''],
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
    $('#progress').textContent = done ? 'Ваша подборка' : `Подбор подарка  /  ${k + 1} из ${questions.length}`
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
      const [occasion, max] = answers.map((a) => a[1])
      const pool = products.filter((p) => p.price <= max)
      const score = (p) =>
        2 * !!(occasion && p.tags.includes(occasion)) -
        (p.category === 'Новый год' && occasion !== 'новый-год' ? 3 : 0)
      const sorted = pool.sort((a, b) => score(b) - score(a)),
        wanted = occasion ? 2 : 0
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
