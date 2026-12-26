'use strict'

// Apply this shared, seller-supplied content after the legacy deployment
// reconciliation so that the historical price and photo fixes stay intact.
const fs = require('node:fs')
const path = require('node:path')
const seller = require('../data/seller-details.json')
const site = require('../data/site.json')

const escape = (value) => String(value).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const name = escape(seller.name)
const inn = escape(seller.inn)
const ogrnip = escape(seller.ogrnip)
const email = escape(seller.email)
const mail = '<a href="mailto:' + email + '">' + email + '</a>'
const telephone = '<a href="tel:' + site.phone.replace(/[^+\d]/g, '') + '">' + escape(site.phone) + '</a>'
const information = 'Сайт носит информационный характер. Оформление и оплата через сайт не осуществляются.'
const demoNotice = 'Демонстрационная версия. Оформление и оплата через сайт не осуществляются.'
const privacyTitle = 'Политика обработки персональных данных'
const discussion = 'Обсудить заказ'

function replaceOnce(text, search, replacement, file) {
  const count = text.split(search).length - 1
  if (count !== 1) throw Error('Ожидалась одна точка обновления (' + count + '): ' + file + ': ' + search.slice(0, 130))
  return text.replace(search, () => replacement)
}

function updateTerms(html, file) {
  const oldSeller = '<h2>Мастерская</h2>'
  const oldChoice = '<h2>Выбор изделия</h2>'
  const start = html.indexOf(oldSeller)
  const end = html.indexOf(oldChoice)
  if (start < 0 || end <= start) throw Error('Не найден раздел продавца: ' + file)
  html = html.slice(0, start) + '<h2>Продавец</h2><p>' + name + '. ИНН ' + inn +
    ', ОГРНИП ' + ogrnip + '. Зарегистрирован ' + escape(seller.registeredOn) + '. Регистрирующий орган: ' +
    escape(seller.registrationAuthority) + '.</p><p>Телефон: ' + telephone + '. Электронная почта: ' + mail +
    '.</p>' + html.slice(end)
  html = replaceOnce(html,
    '<h2>Выбор изделия</h2><p>Каталог показывает примеры ручной работы. Кнопка «Заказать» открывает способы связи. До оформления уточните у мастера возможность изготовления, количество, ингредиенты и аллергены, срок годности и условия хранения.</p>',
    '<h2>Как согласовать заказ</h2><p>' + information +
    ' В каталоге показаны примеры изделий ручной работы. Кнопка «' + discussion +
    '» открывает способы связи с мастером. Сайт не отправляет сообщение автоматически. Условия и подтверждение заказа согласовываются непосредственно с мастером.</p>' +
    '<p>До подтверждения заказа в переписке уточняются возможность и срок изготовления, оформление, количество, состав, аллергены, срок годности и условия хранения выбранного изделия.</p>', file)
  html = replaceOnce(html,
    '<p>Договоритесь в переписке об оформлении, дате, адресе, полной стоимости с доставкой и способе оплаты. Сохраните подтверждение и чек. Платёжные данные на сайте не запрашиваются.</p>',
    '<p>До подтверждения заказа в переписке согласовываются полная стоимость с доставкой, дата и способ получения, а также порядок оплаты. Платёжные данные на сайте не запрашиваются.</p>', file)
  return replaceOnce(html,
    '<h2>Изменение заказа и обращения</h2><p>Если планы изменились, свяжитесь с мастером как можно раньше. Если обнаружили недостаток, сообщите о нём и укажите дату заказа и способ связи. По возможности приложите фотографию. Права покупателя определяются действующим законодательством РФ.</p>',
    '<h2 id="claims">Претензии и возврат</h2><p>Для обращения по заказу, в том числе по поводу возврата, напишите на ' +
    mail + '. Укажите номер заказа, если он есть, или дату и описание заказа, суть обращения и контакт для ответа. ' +
    'При наличии можно приложить фотографию или подтверждение заказа. Права покупателя определяются законодательством РФ.</p>', file)
}

function updatePrivacy(html, file) {
  html = replaceOnce(html, '<span>Персональные данные</span>', '<span>' + privacyTitle + '</span>', file)
  html = replaceOnce(html, '<h1>Персональные данные</h1>', '<h1>' + privacyTitle + '</h1>', file)
  html = replaceOnce(html, '<h2>Просмотр каталога</h2>',
    '<h2>Куда обратиться по вопросам персональных данных</h2><p>' + name + ', ИНН ' + inn + ', ОГРНИП ' + ogrnip +
    '. По вопросам обработки персональных данных: ' + mail + '.</p><h2>Просмотр каталога</h2>', file)
  html = replaceOnce(html, 'Сайт работает без регистрации и не принимает оплату.',
    'Сайт работает без регистрации, не принимает оплату и не отправляет заполненные поля на сервер мастерской.', file)
  html = replaceOnce(html, 'При нажатии на сердечко в вашем браузере сохраняются коды выбранных работ.',
    'При нажатии на сердечко в локальном хранилище браузера сохраняются коды выбранных работ.', file)
  html = replaceOnce(html,
    '<p>При переходе на сторонний сервис применяются его правила обработки данных. Ссылка может содержать подготовленный текст с названием изделия, ценой и адресом страницы. Вы сами отправляете сообщение. Указанные вами пожелания и текст открытки передаются мессенджеру при переходе по ссылке с черновиком. В ссылке на подборку работ этих данных нет. Не указывайте в пожеланиях личные данные.</p>',
    '<p>Поля пожеланий и открытки используются в браузере для подготовки черновика. При выборе ВКонтакте сайт пытается скопировать черновик в буфер обмена, а затем открывает чат. Ссылка на Telegram может содержать сам черновик. Сообщение не отправляется автоматически. При переходе в мессенджер действуют правила соответствующего сервиса.</p>' +
    '<p>Используйте только сведения, необходимые для обсуждения заказа. Пожелания и текст открытки не входят в ссылку на подборку фотографий.</p>', file)
  return html.replace(/<h2>Обращения<\/h2><p>[^<]*<\/p>/, '')
}

function updateContacts(html, file) {
  const marker = '<div class="channels">'
  const contacts = '<p class="seller-contact"><strong>' + name + '</strong><br>ИНН ' + inn +
    ' · ОГРНИП ' + ogrnip + '<br>Электронная почта: ' + mail + '</p>'
  const start = html.indexOf('<main ')
  const end = html.indexOf('</main>', start)
  if (start < 0 || end < 0) throw Error('Не найдена страница контактов: ' + file)
  return html.slice(0, start) + replaceOnce(html.slice(start, end), marker, contacts + marker, file) + html.slice(end)
}

function updateFooter(html, prefix, file) {
  const footer = /<footer>.*?<\/footer>/s
  if (!footer.test(html)) throw Error('Не найден подвал: ' + file)
  const info = '<div class="seller-info" aria-label="Сведения о продавце"><strong>' + name +
    '</strong><span>ИНН ' + inn + '</span><span>ОГРНИП ' + ogrnip +
    '</span>' + mail + '<p>' + information + '</p></div>'
  return html.replace(footer, (fragment) => {
    fragment = replaceOnce(fragment, '<div class="fine">', info + '<div class="fine">', file)
    fragment = replaceOnce(fragment,
      '<a href="' + prefix + 'privacy/">Персональные данные</a>',
      '<a href="' + prefix + 'privacy/">' + privacyTitle + '</a><a href="' +
      prefix + 'terms/#claims">Претензии и возврат</a>', file)
    return fragment
  })
}

module.exports = function applyInformationSite(out, { production = false } = {}) {
  for (const relative of fs.readdirSync(out, { recursive: true })) {
    if (!relative.endsWith('.html')) continue
    const target = path.join(out, relative)
    const file = relative.split(path.sep).join('/')
    const prefix = '../'.repeat(file.split('/').length - 1) || './'
    let html = fs.readFileSync(target, 'utf8')
    // Old campaign pages are redirects, not content pages.
    if (!html.includes('<footer>')) {
      if (!/http-equiv="refresh"/i.test(html)) throw Error('Неожиданная страница без подвала: ' + file)
      continue
    }
    html = updateFooter(html, prefix, file)
    if (file === 'terms/index.html') html = updateTerms(html, file)
    if (file === 'privacy/index.html') html = updatePrivacy(html, file)
    if (file === 'kontakty/index.html') html = updateContacts(html, file)
    if (!production && /^(terms|privacy)\/index\.html$/.test(file)) {
      html = replaceOnce(html,
        'Демонстрационная версия. Условия и сведения о продавце уточняются перед запуском.', demoNotice, file)
    }
    // Smaller buttons on product cards must still fit a narrow catalog grid.
    html = html.replace(/(<button data-order="[^"]*">)Заказать(?=<)/g, '$1Обсудить')
      .replace(/(<span class="tier-cta">)Заказать /g, '$1Обсудить ')
      .replace(/(<button class="btn primary" data-order="[^"]*">)Заказать(?=<)/g, '$1' + discussion)
      .replace(/Нажмите «Заказать»\./g, 'Нажмите «Обсудить» на карточке или напишите мастеру.')
    fs.writeFileSync(target, html)
  }
}
