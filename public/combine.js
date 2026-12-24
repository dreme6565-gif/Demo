'use strict'

// Loaded after app.js, only on the favourites page.
;(() => {
  const panel = $('#mix')
  const opener = $('[data-mix-open]')
  const list = $('.mix-list', panel)
  const next = $('[data-mix-next]', panel)
  const title = $('#mix-title')
  const toggle = $('[data-toggle-choices]', panel)
  const note = $('.mix-note textarea', panel)
  const wishesForm = setupWishes(panel)
  const text = $('#mix-message')
  const copyLabel = $('[data-copy-mix] span')
  const details = { c: 'Цвет', f: 'Форма', b: 'Вид цветов', k: 'Композиция', s: 'Размер', u: 'Упаковка' }
  const messengers = all('[data-messenger]', panel).map((el) => ({
    el,
    channel: el.dataset.messenger,
    base: el.href,
  }))
  const choiceState = new Map()
  const labels = (keys) => [...keys].map((code) => details[code])
  const describe = (keys) => new Intl.ListFormat('ru').format(labels(keys).map((x) => x.toLowerCase()))
  let saved = []
  let editPosition = 0

  // Share only whitelisted catalog identifiers and detail codes. Free text stays out of this URL.
  function ideaURL(selection) {
    const u = new URL('izbrannoe/', siteBase)
    u.searchParams.set(
      'idea',
      selection.map(({ id, keys }) => id + (keys.size ? '.' + [...keys].join('') : '')).join('_'),
    )
    return u.href
  }
  function parseIdea(raw) {
    const items = new Map()
    for (const entry of raw.split('_', products.length + 1)) {
      const [id, codes = '', extra] = entry.split('.')
      if (
        extra !== undefined ||
        !findProduct(id) ||
        items.has(id) ||
        codes.length > Object.keys(details).length ||
        [...codes].some((key) => !Object.hasOwn(details, key))
      )
        return null
      items.set(id, new Set(codes))
    }
    return items.size >= 2 ? items : null
  }
  function readIdea(raw) {
    $('[data-personal]').hidden = true
    const shared = $('[data-shared]')
    shared.hidden = false
    const items = parseIdea(raw)
    const heading = items ? 'Идея для букета' : 'Подборка недоступна'
    $('.favourites h1').textContent = heading
    $('.favourites .crumb span').textContent = heading
    document.title = heading + ' — мастерская Татьяны Дубровской'
    $('.lead', shared).textContent = items
      ? 'Эти работы выбрали для одной композиции. Под фотографиями отмечено, какие детали хочется сохранить.'
      : 'Проверьте, целиком ли скопирована ссылка, или попросите прислать подборку ещё раз.'
    if (!items) return
    for (const [id, keys] of items) {
      const source = $(`[data-saved] [data-id="${id}"]`)
      const row = document.createElement('article')
      row.className = 'idea-work'
      const name = document.createElement('h2')
      name.append($('h3 a', source).cloneNode(true))
      row.append($('.image', source).cloneNode(true), name)
      const caption = document.createElement('p')
      caption.textContent = keys.size ? labels(keys).join(' · ') : 'Детали обсудим с мастером'
      row.append(caption)
      $('[data-idea-list]').append(row)
    }
  }
  const raw = new URLSearchParams(location.search).get('idea')
  if (raw !== null) {
    readIdea(raw)
    return
  }

  const selected = () =>
    saved.filter((id) => choiceState.get(id).on).map((id) => ({ id, keys: choiceState.get(id).keys }))
  function updateCount() {
    const n = selected().length
    next.disabled = n < 2
    $('[data-mix-count]', panel).textContent =
      n < 2 ? 'Выберите минимум две работы' : `Выбрано ${n} из ${saved.length}`
    toggle.textContent = n === saved.length ? 'Снять выбор со всех работ' : 'Выбрать все работы'
    $('.mix-tools', panel).hidden = saved.length < 4
  }
  function rowFor(id) {
    const item = findProduct(id),
      state = choiceState.get(id)
    const row = document.createElement('section')
    row.className = 'mix-item'
    row.dataset.work = id
    const select = document.createElement('label')
    select.className = 'mix-select'
    const check = document.createElement('input')
    check.type = 'checkbox'
    check.checked = state.on
    const photo = document.createElement('img')
    photo.alt = ''
    photo.width = photo.height = 112
    photo.src = root + (item.preview || 'images/catalog/' + item.img + '-sm.webp')
    photo.loading = 'lazy'
    const name = document.createElement('span')
    name.textContent = item.name
    select.append(photo, name, check)
    const chips = document.createElement('div')
    chips.className = 'mix-details'
    chips.setAttribute('role', 'group')
    chips.setAttribute('aria-label', 'Что взять из работы «' + item.name + '»')
    for (const [key, label] of Object.entries(details)) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.dataset.detail = key
      button.setAttribute('aria-pressed', String(state.keys.has(key)))
      button.onclick = () => {
        if (state.keys.has(key)) state.keys.delete(key)
        else state.keys.add(key)
        button.setAttribute('aria-pressed', String(state.keys.has(key)))
      }
      chips.append(button)
    }
    const sync = () => {
      row.classList.toggle('omitted', !check.checked)
      all('button', chips).forEach((button) => (button.disabled = !check.checked))
    }
    check.onchange = () => {
      state.on = check.checked
      sync()
      updateCount()
    }
    sync()
    row.append(select, chips)
    return row
  }
  function renderChoices() {
    list.replaceChildren(...saved.map(rowFor))
    updateCount()
  }
  function syncSaved(ids) {
    if (ids.length === saved.length && ids.every((id, i) => saved[i] === id)) return
    const previous = saved
    saved = ids
    for (const id of previous) if (!saved.includes(id)) choiceState.delete(id)
    for (const id of ids) if (!choiceState.has(id)) choiceState.set(id, { on: true, keys: new Set() })
    if (!ids.length) {
      note.value = ''
      wishesForm.reset()
    }
    const prompt = $('.mix-prompt')
    prompt.hidden = !ids.length
    $('.more-saved', $('[data-personal]')).hidden = !ids.length
    opener.hidden = ids.length < 2
    $('a', prompt).hidden = ids.length >= 2
    $('[data-mix-hint]').textContent =
      ids.length < 2
        ? 'Сохраните ещё одну работу, чтобы взять цвет от одного букета, а форму — от другого.'
        : 'Выберите цвет, форму или упаковку у разных работ. Татьяна получит ваши пожелания и примеры в одном сообщении.'
    if (panel.open) {
      if (ids.length < 2) {
        panel.close()
        return
      }
      renderChoices()
      step(false)
    }
  }
  toggle.onclick = () => {
    const selectAll = selected().length !== saved.length
    for (const id of saved) choiceState.get(id).on = selectAll
    renderChoices()
  }
  function step(preview) {
    if (preview) editPosition = $('.mix-body', panel).scrollTop
    $('[data-edit]').hidden = $('[data-edit-actions]').hidden = preview
    $('[data-preview]').hidden = $('[data-send]').hidden = !preview
    title.textContent = preview ? 'Сообщение Татьяне' : 'Ваш букет'
    title.focus({ preventScroll: true })
    $('.mix-body', panel).scrollTop = preview ? 0 : editPosition
  }
  opener.onclick = () => {
    if (saved.length < 2) return
    renderChoices()
    editPosition = 0
    panel.showModal()
    step(false)
    metric('mix_start')
  }
  $('[data-edit-again]').onclick = () => step(false)
  function prepareMessage() {
    const selection = selected()
    if (selection.length < 2) return
    const hello = 'Здравствуйте, Татьяна! Хочу объединить детали нескольких ваших работ в одном букете.'
    const lines = selection.map(
      ({ id, keys }, index) =>
        `${index + 1}. ${findProduct(id).name}${keys.size ? ' — ' + describe(keys) : ''}`,
    )
    const link = ideaURL(selection)
    const online = location.protocol !== 'file:'
    const wishes = [wishesForm.text(), note.value.trim()].filter(Boolean).join('\n\n')
    const question = 'Подскажите, получится ли так сделать и сколько будет стоить такой букет?'
    const compose = (examples) =>
      [hello, examples, wishes, online ? 'Моя подборка с фотографиями\n' + link : '', question]
        .filter(Boolean)
        .join('\n\n')
    const full = compose(lines.join('\n'))
    // Keep chat links short on mobile. Even the compact draft includes the complete visual selection.
    const chatLinks = messengers.filter((m) => ['telegram', 'whatsapp'].includes(m.channel))
    const tooLong = (msg) => chatLinks.some((m) => draftURL(m.base, msg).length > maxDraftLength)
    const compact = [
      'Здравствуйте, Татьяна! Можно собрать один букет по этим примерам?',
      link,
      wishes,
      'Сколько он будет стоить?',
    ]
      .filter(Boolean)
      .join('\n\n')
    const draft = online && tooLong(full) ? compact : full
    const canPrefill = !tooLong(draft)
    text.textContent = full
    copyLabel.textContent = 'Скопировать текст'
    const view = $('[data-view-mix]')
    view.hidden = !online
    const preview = new URL(location.href)
    preview.search = new URL(link).search
    preview.hash = ''
    view.href = preview.href
    for (const { el, base } of chatLinks) el.href = canPrefill ? draftURL(base, draft) : base
    const chatNames = chatLinks.map((m) => m.el.textContent.trim()).join(' и ')
    $('[data-chat-tip]').textContent =
      canPrefill && chatLinks.length
        ? `${draft === full ? 'В ' + chatNames + ' откроется черновик.' : 'В ' + chatNames + ' откроется короткий черновик со ссылкой на все примеры.'} Для других чатов скопируйте текст. Отправку подтверждаете вы.`
        : 'Скопируйте текст и вставьте его в переписку с Татьяной. Сообщение не отправляется автоматически.'
    step(true)
    metric('mix_preview')
  }
  next.onclick = prepareMessage
  $('[data-copy-mix]').onclick = () => copyDraft(text, copyLabel, 'combined')
  for (const { el, channel } of messengers) el.addEventListener('click', () => metric('mix_' + channel))
  document.addEventListener('favoriteschange', (event) => syncSaved(event.detail))
  renderFavorites()
})()
