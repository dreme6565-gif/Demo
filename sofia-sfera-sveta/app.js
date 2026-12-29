"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
document.documentElement.classList.remove("no-js");

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 760px)");
const menu = $(".menu-button");
const nav = $("#site-nav");
function showMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
}
menu.addEventListener("click", () => showMenu(menu.getAttribute("aria-expanded") !== "true"));
nav.addEventListener("click", (event) => {
  const link = event.target.closest("a[href^='#']");
  if (!link || !narrow.matches) return;
  showMenu(false);
  const target = document.getElementById(link.hash.slice(1));
  if (target) {
    target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    showMenu(false);
    menu.focus();
  }
});
document.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".masthead") && menu.getAttribute("aria-expanded") === "true") showMenu(false);
});
narrow.addEventListener("change", () => showMenu(false));

const directionItems = $$(".direction");
const servicePhotos = $$(".service-photo");
const activateImage = (image) => {
  if (!image?.dataset.src) return;
  image.src = image.dataset.src;
  delete image.dataset.src;
};
const mediaNear = new IntersectionObserver((entries, observer) => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    observer.unobserve(target);
    if (target.classList.contains("service-photography")) {
      activateImage($('[data-photo="face"]',target));
    } else if (target.classList.contains("directions")) {
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 90));
      idle(() => servicePhotos.forEach(activateImage), {timeout: 650});
    } else {
      const picture = $("[data-deferred-picture]",target);
      $$("source[data-srcset]",picture).forEach((source) => {
        source.srcset = source.dataset.srcset;
        delete source.dataset.srcset;
      });
      activateImage($("img",picture));
    }
  }
}, {rootMargin:"110px 0px"});
[$(".service-photography"),$(".directions"),$(".interior-image")].forEach((element) => mediaNear.observe(element));

let photoRequest = 0;
async function switchPhoto(direction) {
  const candidate = servicePhotos.find((image) => image.dataset.photo === direction);
  if (!candidate || candidate.classList.contains("is-active")) {
    photoRequest++;
    return;
  }
  const token = ++photoRequest;
  activateImage(candidate);
  try {
    await candidate.decode();
  } catch {
    if (!candidate.complete || !candidate.naturalWidth) return;
  }
  if (token !== photoRequest) return;
  servicePhotos.forEach((photo) => photo.classList.toggle("is-active", photo === candidate));
}
directionItems.forEach((item) => {
  const label = $("summary", item);
  label.addEventListener("click", (event) => {
    if (item.open) event.preventDefault();
  });
  item.addEventListener("toggle", () => {
    if (!item.open) return;
    directionItems.forEach((other) => { if (other !== item) other.open = false; });
    void switchPhoto(item.dataset.direction);
  });
});

const prices = [
  {id:"moisturize",category:"face",name:"Увлажняющий уход",price:2500},
  {id:"cleanse",category:"face",name:"Очищающий уход",price:3200},
  {id:"restore",category:"hair",name:"Восстанавливающий уход",price:1800},
  {id:"style",category:"hair",name:"Укладка",price:2000},
  {id:"manicure",category:"hands",name:"Маникюр",price:1600},
  {id:"hands-spa",category:"hands",name:"SPA-уход",price:900}
];
const selected = new Set();
const priceList = $("#price-list");
const filterButtons = $$(".filters button");
const receiptEmpty = $("#receipt-empty");
const receiptDetails = $("#receipt-details");
const receiptList = $("#receipt-list");
const receiptTotal = $("#receipt-total");
const miniTotal = $("#mini-total");
const receiptCount = $("#receipt-count");
const book = $("#receipt-book");
const clear = $("#clear-selection");
const rubles = new Intl.NumberFormat("ru-RU");
const format = (number) => rubles.format(number) + " ₽";
const countLabel = (count) => count === 1 ? "услуга" : count < 5 && count > 1 ? "услуги" : "услуг";
const whatsapp = "https://wa.me/79856155655";
let category = "all";
let previousTotal = 0;
let expandedByUser = false;

function el(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}
receiptDetails.open = !narrow.matches;
receiptDetails.addEventListener("toggle", () => {
  if (selected.size) expandedByUser = receiptDetails.open;
});
narrow.addEventListener("change", () => {
  receiptDetails.open = !narrow.matches;
  expandedByUser = receiptDetails.open;
});
function showCategory(next) {
  category = next;
  filterButtons.forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.filter === category)));
  const items = prices.filter((item) => category === "all" || item.category === category);
  priceList.replaceChildren(...items.map((item) => {
    const row = el("li");
    const control = el("button","price-row");
    control.type = "button";
    control.dataset.item = item.id;
    control.append(el("span","price-name",item.name), el("span","price-value",format(item.price)), el("span","price-mark","+"));
    control.lastChild.setAttribute("aria-hidden","true");
    row.append(control);
    return row;
  }));
  paintSelections();
}
function paintSelections() {
  $$("[data-item]",priceList).forEach((button) => {
    const enabled = selected.has(button.dataset.item);
    button.setAttribute("aria-pressed", String(enabled));
    button.lastElementChild.textContent = enabled ? "✓" : "+";
  });
}
function renderReceipt() {
  const choices = prices.filter((item) => selected.has(item.id));
  const sum = choices.reduce((total,item) => total + item.price,0);
  receiptEmpty.hidden = choices.length > 0;
  receiptDetails.hidden = choices.length === 0;
  if (choices.length) receiptDetails.open = expandedByUser || (!narrow.matches && !previousTotal);
  receiptCount.textContent = choices.length + " " + countLabel(choices.length);
  if (sum !== previousTotal) {
    receiptTotal.value = format(sum);
    miniTotal.textContent = format(sum);
    receiptTotal.classList.remove("bump");
    if (!reduced.matches) requestAnimationFrame(() => receiptTotal.classList.add("bump"));
  }
  previousTotal = sum;
  receiptList.replaceChildren(...choices.map((item) => {
    const row = el("li","receipt-item");
    const button = el("button",null,"×");
    button.type = "button";
    button.dataset.remove = item.id;
    button.setAttribute("aria-label","Убрать «" + item.name + "»");
    row.append(el("span",null,item.name),el("span","price-value",format(item.price)),button);
    return row;
  }));
  const message = choices.length
    ? ["Здравствуйте! Хочу записаться в «Сферу красоты».","",...choices.map((item) => "• " + item.name + " — " + format(item.price)),"","Ориентировочная сумма по демо-прайсу: " + format(sum) + ".","Подскажите, пожалуйста, актуальные цены и свободное время."].join("\n")
    : "Здравствуйте! Хочу записаться в «Сферу красоты». Подскажите, пожалуйста, свободное время.";
  book.href = whatsapp + "?text=" + encodeURIComponent(message);
}
function changeItem(id) {
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  paintSelections();
  renderReceipt();
}
filterButtons.forEach((button) => button.addEventListener("click", () => showCategory(button.dataset.filter)));
$$("[data-open-category]").forEach((link) => link.addEventListener("click", () => showCategory(link.dataset.openCategory)));
priceList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-item]");
  if (button) changeItem(button.dataset.item);
});
receiptList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  const before = $$("[data-remove]",receiptList).indexOf(button);
  changeItem(button.dataset.remove);
  const remaining = $$("[data-remove]",receiptList);
  const next = remaining[Math.min(before, remaining.length - 1)];
  (next || book).focus({preventScroll:true});
});
clear.addEventListener("click", () => {
  selected.clear();
  paintSelections();
  renderReceipt();
  book.focus({preventScroll:true});
});
showCategory("all");
renderReceipt();

const scenes = $$(".scene");
const visibleScenes = new Set();
const clamp = (x, low, high) => Math.min(high,Math.max(low,x));
let frame = 0;
const observation = new IntersectionObserver((entries) => {
  for (const {target,isIntersecting} of entries) {
    target.classList.toggle("is-visible", isIntersecting && !reduced.matches);
    if (isIntersecting) visibleScenes.add(target);
    else visibleScenes.delete(target);
  }
  queueMotion();
}, {rootMargin:"80px 0px"});
scenes.forEach((scene) => observation.observe(scene));
function sampleMotion() {
  frame = 0;
  if (reduced.matches || document.hidden) return;
  const height = innerHeight;
  const mobile = narrow.matches;
  const positions = Array.from(visibleScenes, (scene) => [scene,scene.getBoundingClientRect()]);
  for (const [scene,{top,height:sceneHeight}] of positions) {
    const percent = clamp((height - top) / (height + sceneHeight),0,1);
    const out = clamp(-top / Math.max(1,sceneHeight),0,1);
    const travel = mobile ? 35 : 85;
    scene.style.setProperty("--sweep",((percent - .5) * travel).toFixed(2) + "px");
    scene.style.setProperty("--drift",(-out * (mobile ? 5 : 17)).toFixed(2) + "px");
    scene.style.setProperty("--type",(-out * (mobile ? 5 : 14)).toFixed(2) + "px");
    scene.style.setProperty("--zoom",(1 + percent * .039).toFixed(4));
    scene.style.setProperty("--glow",(.22 + Math.sin(percent * Math.PI) * .44).toFixed(3));
  }
}
function queueMotion() {
  if (!frame && !reduced.matches && !document.hidden) frame = requestAnimationFrame(sampleMotion);
}
window.addEventListener("scroll",queueMotion,{passive:true});
window.addEventListener("resize",queueMotion,{passive:true});
document.addEventListener("visibilitychange",() => {
  scenes.forEach((scene) => scene.classList.toggle("is-visible",!document.hidden && !reduced.matches && visibleScenes.has(scene)));
  queueMotion();
});
reduced.addEventListener("change",() => {
  scenes.forEach((scene) => scene.classList.toggle("is-visible",!reduced.matches && visibleScenes.has(scene)));
  queueMotion();
});
