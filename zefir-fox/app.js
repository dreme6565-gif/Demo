"use strict";const $=(e,t=document)=>t.querySelector(e),all=(e,t=document)=>Array.from(t.querySelectorAll(e)),{products,telegram,wa,counter,sizeGroups,occasions}=JSON.parse($("#app-data").textContent),{root,page,product}=document.body.dataset,siteBase=new URL(root||"./",document.baseURI),findProduct=e=>products.find(t=>t.id===e),fmt=e=>Intl.NumberFormat("ru-RU",{useGrouping:"always"}).format(e)+" ₽",motion=!matchMedia("(prefers-reduced-motion: reduce)").matches,savedKey="td-zefir-favourites-v2",legacySavedKey="td-zefir-favourites-v1",storeGet=(e,t)=>{try{return JSON.parse(localStorage.getItem(e))??t}catch{return t}},storeSet=(e,t)=>{try{return localStorage.setItem(e,JSON.stringify(t)),!0}catch{return!1}},metric=(e,t)=>{counter&&window.ym&&storeGet("td-analytics",!1)&&window.ym(counter,"reachGoal",e,t?{product:t}:{})};function analytics(){if(!counter)return;const e=document.createElement("section");e.className="consent",e.setAttribute("aria-label","Разрешение на аналитику"),e.innerHTML=`<p>Разрешить Яндекс Метрике считать посещения и переходы к заказу? Сайт работает и без аналитики. <a class="inline" href="${root}privacy/">Подробнее</a></p><button class="btn primary">Разрешить</button><button class="btn secondary">Отказаться</button>`,document.body.append(e);const t="td-analytics";if(e.hidden=storeGet(t,null)!==null,$("[data-cookies]").onclick=()=>e.hidden=!1,all("button",e).forEach((a,o)=>a.onclick=()=>{const s=storeGet(t,!1);e.hidden=!0,storeSet(t,o===0)&&s!==(o===0)&&location.reload()}),storeGet(t,!1)!==!0)return;window.ym=function(){(window.ym.a=window.ym.a||[]).push(arguments)},window.ym.l=Date.now();const n=document.createElement("script");n.async=!0,n.src="https://mc.yandex.ru/metrika/tag.js",document.head.append(n),window.ym(counter,"init",{clickmap:!1,trackLinks:!1,webvisor:!1,accurateTrackBounce:!0}),page==="product"&&metric("product_view",product),page==="catalog"&&metric("catalog_view")}analytics();
// v1 stored IDs only; keep those favorites without guessing which format was meant.
function favoriteTier(item,index){return item?.tiers?.length>1&&Number.isInteger(index)&&index>=0&&index<item.tiers.length?index:null}
function readFavorites(){
 const stored=storeGet(savedKey,null),legacy=storeGet(legacySavedKey,[]);
 const rows=Array.isArray(stored)?stored:Array.isArray(legacy)?legacy:[];
 const favorites=new Map;
 for(const row of rows){
  const [id,index]=Array.isArray(row)?row:[row,null];
  const item=findProduct(id);
  if(item)favorites.set(id,favoriteTier(item,index));
 }
 return favorites;
}
const writeFavorites=entries=>storeSet(savedKey,[...entries]);
function setVariantParam(url,index){
 if(index===null)url.searchParams.delete("variant");
 else url.searchParams.set("variant",String(index));
 return url;
}
function savedCardVariant(card,item,index){
 if(!(item?.tiers?.length>1))return;
 const tier=index===null?null:item.tiers[index];
 const meta=$(".meta",card),price=$(".price-row b",card);
 if(meta)meta.textContent=tier?tier[0]:item.size;
 if(price)price.textContent=tier?fmt(tier[1]):(item.from?"от ":"")+fmt(item.price);
 card.dataset.price=String(tier?tier[1]:item.price);
 for(const link of all("a[href]",card)){
  const url=setVariantParam(new URL(link.href),index);
  if(url.href!==link.href)link.href=url.href;
 }
}
let toastTimer;function toast(e){const t=$(".toast");t.textContent=e,t.classList.add("show"),clearTimeout(toastTimer),toastTimer=setTimeout(()=>t.classList.remove("show"),2100)}function renderFavorites(){
 const favorites=readFavorites();
 for(const button of all("[data-fav]")){
  const item=findProduct(button.dataset.fav);
  if(!item)continue;
  const on=favorites.has(item.id);
  button.setAttribute("aria-pressed",String(on));
  button.setAttribute("aria-label",(on?"Убрать из избранного — ":"В избранное — ")+item.name);
 }
 const count=$("[data-count]");
 count.hidden=!favorites.size;
 count.textContent=favorites.size;
 count.closest("a").setAttribute("aria-label",favorites.size?`Избранное, работ — ${favorites.size}`:"Избранное");
 if(page==="saved"){
  $("[data-no-fav]").hidden=!!favorites.size;
  $("[data-saved]").hidden=!favorites.size;
  for(const card of all("[data-saved] .card")){
   const id=card.dataset.id;
   card.hidden=!favorites.has(id);
   savedCardVariant(card,findProduct(id),favorites.get(id)??null);
  }
  document.dispatchEvent(new CustomEvent("favoriteschange",{detail:[...favorites.keys()]}));
 }
 return favorites;
}
renderFavorites();
window.addEventListener("pageshow",renderFavorites);
window.addEventListener("storage",renderFavorites);
for(const button of all("[data-fav]"))button.onclick=()=>{
 const id=button.dataset.fav,item=findProduct(id);
 if(!item)return;
 const favorites=readFavorites(),already=favorites.has(id);
 if(already)favorites.delete(id);
 else{
  const selected=id===product?$("[data-choices] input:checked"):null;
  favorites.set(id,favoriteTier(item,selected?Number(selected.value):null));
 }
 if(writeFavorites(favorites)){
  renderFavorites();
  toast(already?"Убрано из избранного":favorites.size>=2?"В избранном можно объединить работы":"Добавлено в избранное");
 }else toast("Браузер запретил сохранение");
};
const menu=$("#mobile-menu"),order=$("#order"),menuBtn=$(".menu-open");menuBtn.onclick=()=>{menu.showModal(),menuBtn.setAttribute("aria-expanded","true")},menu.onclose=()=>menuBtn.setAttribute("aria-expanded","false"),all("dialog").forEach(e=>{$("[data-close]",e).onclick=()=>e.close(),e.addEventListener("click",t=>{let n=e.getBoundingClientRect();t.target===e&&(t.clientX<n.left||t.clientX>n.right||t.clientY<n.top||t.clientY>n.bottom)&&e.close()})});const pickerQuestions=[
 {title:"По какому поводу?",label:"Повод",key:"giftOccasion",choices:[["День рождения","день-рождения"],["8 Марта","8-марта"],["Новый год","новый-год"],["День учителя","учителю"],["14 февраля","любимая"],["Юбилей","день-рождения"],["Другой повод или просто так",""]]},
 {title:"Какой бюджет?",label:"Бюджет",key:"giftBudget",choices:[["До 1 000 ₽",1000],["До 2 000 ₽",2000],["До 3 000 ₽",3000],["До 5 000 ₽",5000],["Любой",Infinity]]},
 {title:"Какая цветовая гамма?",label:"Цветовая гамма",key:"giftPalette",choices:[["Нежная пастельная","pastel"],["Бело-кремовая","cream"],["Яркая","bright"],["Другая — обсудим","custom"],["На выбор мастера","any"]]}
];
function pickerSummary(answers){return pickerQuestions.map((q,i)=>q.label+" — "+q.choices[answers[i]][0]).join("\n")}
function readLinkedPicker(){const params=new URLSearchParams(location.search),ids=pickerQuestions.map(q=>params.get(q.key));if(ids.some((v,i)=>v===null||!/^(0|[1-9]\d*)$/.test(v)||Number(v)>=pickerQuestions[i].choices.length))return "";return pickerSummary(ids.map(Number))}
let pickerNote=page==="product"?readLinkedPicker():"";

// Suppress long-press link previews on touch-only controls, not on selectable page text or form fields.
const touchControls="header a,header button,#mobile-menu a,#mobile-menu button,footer nav a,.card a,.card button,.hero-actions a,.crumb a,.btn:not(.tel),.round,.saved,.menu-open,.price-row button,.premium-zoom,.premium-detail,.gift-slides a,.main-photo,.thumbs button,#options button,.variant-choices label,.tiers button,.chips button,.occasions button,.prices a",touchOnly=matchMedia("(hover: none) and (pointer: coarse)");
let recentTouch=null;
document.addEventListener("touchstart",event=>{
 if(!touchOnly.matches||!(event.target instanceof Element))return;
 const control=event.target.closest(touchControls);
 recentTouch=control?{control,at:Date.now()}:null;
},{passive:true,capture:true});
document.addEventListener("pointerdown",event=>{
 if(event.pointerType==="mouse"&&!event.sourceCapabilities?.firesTouchEvents)recentTouch=null;
},{capture:true});
document.addEventListener("contextmenu",event=>{
 if(!touchOnly.matches||!(event.target instanceof Element))return;
 const target=event.target.closest(touchControls);
 if(target&&(event.pointerType==="touch"||event.sourceCapabilities?.firesTouchEvents||(recentTouch?.control===target&&Date.now()-recentTouch.at<1800)))event.preventDefault();
});
let inquiry="",orderId="";function setupWishes(e){const t=$("[data-size]",e),n=$("[data-colours]",e),a=$("[data-wrap]",e),o=$("[data-card]",e),s=$("[data-greeting]",e),c=()=>s.parentElement.hidden=!o.checked;return o.addEventListener("input",c),{size:t,reset(){for(const i of[t,n,a,s])i.value="";o.checked=!1,c()},text(){const i=(l,u)=>u.value.trim()&&l+" — "+u.value.trim(),r=s.value.trim()?`Текст открытки
«`+s.value.trim()+"»":"Добавьте, пожалуйста, открытку. Текст пришлю позже.";return[!t.parentElement.hidden&&i("Размер",t),i("Оттенки",n),i("Оформление",a),o.checked&&r].filter(Boolean).join(`
`)}}}function draftURL(e,t){const n=new URL(e);return n.searchParams.set("text",t),n.href}const maxDraftLength=4e3,orderWishes=setupWishes(order),format=$("[data-format]",order),chats=[["telegram",telegram,"Telegram"],["whatsapp",wa,"WhatsApp"]].filter(([,e])=>e);function orderFormats(e){return e?e.tiers?.length>1?e.tiers.map(([n,a],o)=>({item:e,label:n,price:a,index:o})):(sizeGroups.find(n=>n.includes(e.id))||[e.id]).map(n=>{const a=findProduct(n);return{item:a,label:a.tiers?.[0]?.[0]||a.size,price:a.price}}):[]}function openOrder(e){menu.open&&menu.close();const t=findProduct(e.dataset.order||(e.dataset.inquiry?"":product)),n=$(".selected",order);n.hidden=!t,orderWishes.reset(),$(".draft",order).open=!1;const a=orderFormats(t),o=t?.tiers?.length>1&&variants?.dataset.choices===t.id?Number($("input:checked",variants).value):(page==="saved"&&e.closest("[data-saved]")?readFavorites().get(t?.id)??0:0),s=a.findIndex(d=>d.item===t&&(d.index??0)===o);format.parentElement.hidden=a.length<2,$("span",format.parentElement).textContent=t?.id==="zavitki"?"Количество в коробочке":"Размер и вариант",format.replaceChildren(...a.map(({item:d,label:f,price:g,index:v},w)=>{const y=f.split(" · ").at(-1);if(v!=null)return new Option(f+" — "+fmt(g),String(w));const p=d.name.replace(/^Букет «(.+)»$/,"$1");return new Option(p+" · "+y,String(w))}),new Option("Свой вариант","custom")),format.selectedIndex=s;const c=e.closest("[data-themed]")?$("[data-theme][aria-pressed=true]").dataset.theme:t?.id===product?new URLSearchParams(location.search).get("theme"):null,i=occasions.find(d=>d.slug===c&&d.ids.includes(t?.id)),r=i?"Повод — "+i.name:"";$("[data-occasion]",order).textContent=r,$("[data-occasion]",order).hidden=!i;let l=a[s];function u(){const d=format.value==="custom"||a.length===1&&!!orderWishes.size.value.trim();orderWishes.size.parentElement.hidden=a.length>1&&!d,orderWishes.size.placeholder=t?.id==="zavitki"?"Например, 10 штук":t&&!d?"Как в примере":"Например, 20 см",d||(l=a[format.selectedIndex]);const f=l?.item;orderId=f?.id||"";let g,v="";if(f){const{label:p,price:m,index:h}=l,x=fmt(m),k=root+(f.preview||"images/catalog/"+f.img+"-sm.webp"),b=$(".order-thumb img",n);b.getAttribute("src")!==k&&(b.src=k),$("h3",n).textContent=f.name,$("b",n).textContent=d?"Стоимость уточним":x,g=d?`Хочу заказать похожую работу в другом размере. Сколько это будет стоить?
За основу — ${f.name}`:`Можно заказать такую работу?
${f.name} · ${p} · ${x}`;const L=new URL(f.url,siteBase);h!=null&&!d&&L.searchParams.set("variant",h),location.protocol!=="file:"&&(v=L.href)}else g=e.dataset.inquiry?`Хочу уточнить детали заказа. Выбранный вариант — ${e.dataset.inquiry}.`:inquiry||"Помогите, пожалуйста, подобрать подарок из зефира.";const w=["Здравствуйте, Татьяна! "+g,!pickerNote&&r,pickerNote,orderWishes.text(),v].filter(Boolean).join(`
`);$("#message").textContent=w,$("[data-copy] span",order).textContent="Скопировать текст";const y=chats.length&&chats.every(([,p])=>draftURL(p,w).length<=maxDraftLength);for(const[p,m]of chats)$(`[data-channel="${p}"]`,order).href=y?draftURL(m,w):m;$("[data-order-tip]",order).textContent=y?"В "+chats.map(([,,p])=>p).join(" и ")+" откроется черновик. Для других чатов скопируйте текст.":"Скопируйте сообщение и вставьте его в чат с Татьяной."}order.oninput=u,u(),order.showModal(),$(".order-body",order).scrollTop=0,metric("order_open",orderId)}all("[data-order]").forEach(e=>e.onclick=()=>openOrder(e)),all("[data-channel]").forEach(e=>e.addEventListener("click",()=>metric("order_"+e.dataset.channel,order.open?orderId:product)));
async function copyDraft(message, label, key, { fromChat = false } = {}) {
 const draft = message.textContent;
 const preview = message.closest("details");
 const wasOpen = preview?.open;
 let selection;
 function copySelection() {
  if (preview) preview.open = true;
  selection = window.getSelection();
  if (!selection) return false;
  const range = document.createRange();
  range.selectNodeContents(message);
  selection.removeAllRanges();
  selection.addRange(range);
  const writeDraft = event => {
   if (!event.clipboardData) return;
   event.clipboardData.setData("text/plain", draft);
   event.preventDefault();
  };
  document.addEventListener("copy", writeDraft, { once: true });
  try { return document.execCommand("copy"); }
  catch { return false; }
  finally { document.removeEventListener("copy", writeDraft); }
 }
 // For a new-tab link, try while the click still has browser activation.
 // The anchor always follows its native navigation, even if all copy methods fail.
 let copied = fromChat && copySelection();
 if (!copied) {
  try {
   await navigator.clipboard.writeText(draft);
   copied = true;
  } catch {
   if (!fromChat) copied = copySelection();
  }
 }
 if (message.textContent !== draft) return copied;
 if (copied) {
  selection?.removeAllRanges();
  if (fromChat && preview && !wasOpen) preview.open = false;
  label.textContent = fromChat ? "Текст скопирован, вставьте его в чат" : "Текст скопирован";
  metric("copy_order", key);
 } else {
  if (preview) preview.open = true;
  label.textContent = fromChat
   ? "Не удалось скопировать. Скопируйте текст вручную и вставьте его в чат."
   : "Текст выделен — скопируйте вручную";
 }
 return copied;
}
$("#order [data-channel='vk']").addEventListener("click", () => {
 void copyDraft($("#message"), $("[data-order-tip]", order), orderId, { fromChat: true });
});
if($("[data-copy]").onclick=()=>copyDraft($("#message"),$("[data-copy] span"),orderId),matchMedia("(hover: hover) and (min-width: 761px)").matches)for(const e of all("[data-hover-src]"))e.closest(".image").addEventListener("pointerenter",function loadAlternate(event){if(event.pointerType==="touch")return;this.removeEventListener("pointerenter",loadAlternate);e.fetchPriority="low";e.srcset=e.dataset.hoverSrcset;e.src=e.dataset.hoverSrc;e.decode().then(()=>e.classList.add("ready")).catch(()=>{})});if(page==="catalog"){const e=$("input[type=search]"),t=$("#sort"),n=$("[data-collections]"),a=$("#all-works"),o=$("[data-toggle-all]"),s=$("[data-catalog]"),c=all(".card",s),i=JSON.parse(n.dataset.legacy),r=new URLSearchParams(location.search).get("type");Object.hasOwn(i,r)&&location.protocol!=="file:"&&location.replace(i[r]+"/");const l=g=>g.toLocaleLowerCase("ru").replaceAll("ё","е").replace(/[-–—]/g," ").replace(/\s+/g," ").trim();let u=!1;const d=()=>{const g=l(e.value),v=!!(u||g||t.value);if(a.hidden=!v,n.hidden=v,o.setAttribute("aria-expanded",String(v)),o.firstChild.textContent=v?"К группам ":"Все изделия ",!v)return;let w=0;const y=[...c];t.value&&y.sort((p,m)=>(p.dataset.price-m.dataset.price)*(t.value==="low"?1:-1));for(const p of y){const m=findProduct(p.dataset.id),h=l([m.name,m.category,m.group,m.alt,m.extra,m.price,...m.tags,p.textContent,...(m.tiers||[]).flat()].join(" "));p.hidden=!g.split(" ").every(x=>h.includes(x)),p.hidden||w++,s.append(p)}$(".empty",a).hidden=w!==0},f=()=>{e.value="",t.value="",u=!1,d()};o.onclick=()=>{a.hidden?(u=!0,d()):f()},e.oninput=d,t.onchange=d,$("[data-reset]").onclick=f,addEventListener("pageshow",d),d()}if($("[data-themed]")){const e=all("[data-theme]"),t=$("[data-themed]"),n=o=>{const s=o.dataset.items.split(" ");e.forEach(c=>c.setAttribute("aria-pressed",String(c===o)));for(const c of all(".card",t))c.hidden=!s.includes(c.dataset.id);for(const c of s){const i=$(`[data-id="${c}"]`,t);for(const r of all("a",i)){const l=new URL(r.href);l.searchParams.set("theme",o.dataset.theme),r.href=l.href}t.append(i)}$(".theme-copy h2").textContent=o.dataset.title,$(".theme-copy p").textContent=o.dataset.description,$(".theme-note").hidden=o.dataset.theme!=="23-fevralya"};for(const o of e)o.onclick=()=>{n(o);const s=new URL(location.href);s.searchParams.set("theme",o.dataset.theme),s.protocol!=="file:"&&history.replaceState(null,"",s)};const a=new URLSearchParams(location.search).get("theme");n(e.find(o=>o.dataset.theme===a)||e[0])}const variants=$("[data-choices]");if(variants){const e=findProduct(variants.dataset.choices),t=all("input",variants),n=(o,s)=>{o.checked=!0;const c=$("[data-selected-price]");if(c&&(c.textContent=fmt(e.tiers[o.value][1])),s&&location.protocol!=="file:"){const i=new URL(location.href);i.searchParams.set("variant",o.value),history.replaceState(null,"",i)}},a=new URLSearchParams(location.search).get("variant");n(t.find(o=>o.value===a)||t[0],!1);for(const o of t)o.onchange=()=>{n(o,!0);const favorites=readFavorites(),index=favoriteTier(e,Number(o.value));if(favorites.has(e.id)&&favorites.get(e.id)!==index){favorites.set(e.id,index);if(writeFavorites(favorites))renderFavorites();else toast("Браузер запретил сохранение")}}}
function attachSingleFingerSwipe(element, onSwipe, minX, maxY) {
 let start = null;
 element.addEventListener("touchstart", event => {
  start = event.touches.length === 1
   ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
   : null;
 }, { passive: true });
 element.addEventListener("touchend", event => {
  const beginning = start;
  start = null;
  if (!beginning || event.changedTouches.length !== 1 || event.touches.length !== 0) return;
  const dx = event.changedTouches[0].clientX - beginning.x;
  const dy = event.changedTouches[0].clientY - beginning.y;
  if (Math.abs(dx) > minX && Math.abs(dy) < maxY) onSwipe(dx < 0 ? 1 : -1);
 }, { passive: true });
 element.addEventListener("touchcancel", () => { start = null; }, { passive: true });
}
const album=$(".gift-album");if(album){const e=all(".gift-slides a",album),t=$(".album-controls",album),[n,a]=all("button",t);t.hidden=!1;let o=0;const s=r=>{e[o].hidden=!0,o=(o+r+e.length)%e.length,e[o].hidden=!1,$("span",t).textContent=`${o+1} из ${e.length}`};n.onclick=()=>s(-1),a.onclick=()=>s(1),album.onkeydown=r=>{if(!["ArrowLeft","ArrowRight"].includes(r.key))return;const l=r.target.closest("a");r.preventDefault(),s(r.key==="ArrowRight"?1:-1),l&&e[o].focus({preventScroll:!0})};attachSingleFingerSwipe(album,s,50,40);}if(page==="product"&&$(".gallery")){let c=function(i){s=(i+n.length)%n.length,n.forEach((d,f)=>d.setAttribute("aria-pressed",String(f===s)));const r=n[s],l=$("img",r),u=r.dataset.fullSrc||l.src;t&&(r.dataset.avifSrcset?t.srcset=r.dataset.avifSrcset:t.removeAttribute("srcset")),e.srcset=r.dataset.fullSrcset||l.srcset,e.src=u,e.alt=l.alt,a.open&&(v&&(r.dataset.avifSrcset?v.srcset=r.dataset.avifSrcset:v.removeAttribute("srcset")),o.srcset=r.dataset.fullSrcset||l.srcset,o.src=u,o.alt=l.alt),$(".position",a).textContent=s+1+" / "+n.length};const e=$(".main-photo img"),t=$('.main-photo source[type="image/avif"]'),n=all("[data-pic]"),a=$("#lightbox"),o=$("img",a),v=$('source[type="image/avif"]',a);let s=0;n.length===1&&($(".thumbs").hidden=!0,all(".prev,.next,.position",a).forEach(i=>i.hidden=!0)),n.forEach((i,r)=>i.onclick=()=>c(r)),$(".main-photo").onclick=()=>{a.showModal(),c(s)},$(".prev",a).onclick=()=>c(s-1),$(".next",a).onclick=()=>c(s+1),a.addEventListener("keydown",i=>{i.key==="ArrowRight"&&c(s+1),i.key==="ArrowLeft"&&c(s-1)});for(const image of [o,e]) attachSingleFingerSwipe(image, step => c(s + step),55,45);new IntersectionObserver(([i])=>$(".sticky-buy").classList.toggle("on",!i.isIntersecting),{rootMargin:"-65px 0px 0px"}).observe($(".buy"))}
if(product==="bolshoy-buket"){
 const box=$("#premium-lightbox");
 if(box&&typeof box.showModal==="function"){
  const img=$("[data-premium-photo]",box),source=$("[data-premium-source]",box),caption=$("[data-premium-caption]",box),counter=$("[data-premium-count]",box),close=$("[data-close]",box);
  const items=[
   {file:"bolshoy-buket-illustration",alt:"Букет «Премиум» — общий вид",caption:"Общий вид букета"},
   {file:"bolshoy-buket-detail",alt:"Букет «Премиум» — крупный план зефирных цветов",caption:"Детали зефирных цветов"}
  ];
  const url=(file,suffix,ext)=>root+"images/catalog/"+file+suffix+"."+ext+"?v=fast2";
  let index=-1,trigger=null;
  function showPhoto(next){
   const selected=(next+items.length)%items.length,item=items[selected];
   if(index!==selected){
    source.srcset=url(item.file,"-380","avif")+" 380w, "+url(item.file,"-600","avif")+" 600w, "+url(item.file,"","avif")+" 1024w";
    img.srcset=url(item.file,"-sm","webp")+" 580w, "+url(item.file,"","webp")+" 1024w";
    img.src=url(item.file,"-sm","webp"); img.alt=item.alt;
    index=selected;
   }
   caption.textContent=item.caption;counter.textContent=(selected+1)+" из "+items.length;
  }
  for(const opener of all("[data-premium-open]"))opener.addEventListener("click",()=>{
   trigger=opener;box.showModal();showPhoto(Number(opener.dataset.premiumOpen));close.focus({preventScroll:true});
  });
  const prev=$("[data-premium-prev]",box),next=$("[data-premium-next]",box);
  prev.addEventListener("click",()=>showPhoto(index-1));next.addEventListener("click",()=>showPhoto(index+1));
  box.addEventListener("keydown",event=>{
   if(event.key==="ArrowLeft"||event.key==="ArrowRight"){event.preventDefault();showPhoto(index+(event.key==="ArrowLeft"?-1:1))}
  });
  box.addEventListener("close",()=>{trigger?.focus({preventScroll:true});trigger=null});
  let start=null;
  img.addEventListener("touchstart",event=>{start=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null},{passive:true});
  img.addEventListener("touchend",event=>{
   if(!start||event.changedTouches.length!==1){start=null;return}
   const dx=event.changedTouches[0].clientX-start.x,dy=event.changedTouches[0].clientY-start.y;start=null;
   if(Math.abs(dx)>55&&Math.abs(dy)<45)showPhoto(index+(dx<0?1:-1))
  },{passive:true});
  img.addEventListener("touchcancel",()=>{start=null},{passive:true});
 }
}
if(page==="picker"){
 const answers=[],heading=$(".picker h1"),options=$("#options"),back=$("#prev"),results=$("#results"),progress=$("#progress"),cards=all("#results .card");
 function renderPicker(move=true){
  const step=answers.length,done=step===pickerQuestions.length;
  $(".picker").classList.toggle("done",done); options.replaceChildren(); back.hidden=!step; results.hidden=!done;
  progress.textContent=done?"Ваша подборка":`Шаг ${step+1} из ${pickerQuestions.length}`;
  heading.textContent=done?"Идеи для вас":pickerQuestions[step].title;
  if(done){
   const occasion=pickerQuestions[0].choices[answers[0]][1],budget=pickerQuestions[1].choices[answers[1]][1];
   const ranked=products.filter(p=>p.price<=budget).sort((a,b)=>score(b)-score(a));
   function score(p){return 2*!!(occasion&&p.tags.includes(occasion))-(p.category==="Новый год"&&occasion!=="новый-год"?3:0)}
   const matches=ranked.filter(p=>score(p)>=(occasion?2:0)),chosen=(matches.length?matches:ranked).slice(0,4);
   for(const card of cards)card.hidden=true;
   for(const item of chosen){
    const card=$(`[data-id="${item.id}"]`,results);
    if(!card)continue;
    card.hidden=false; $(".grid",results).append(card);
    for(const link of all("a[href]",card)){
     const url=new URL(link.href);
     pickerQuestions.forEach((q,i)=>url.searchParams.set(q.key,String(answers[i])));
     link.href=url.href;
    }
   }
   pickerNote=pickerSummary(answers);
   $(".lead",results).textContent=pickerNote.replaceAll("\n"," · ")+(chosen.length?". Подходящие примеры по бюджету; цветовую гамму, наличие и окончательную цену уточним у мастера.":". В каталоге нет подходящих вариантов по этому бюджету. Обсудите свой вариант с Татьяной.");
   inquiry="Хочу обсудить подарок. Что посоветуете?";
   metric("picker_result");
  }else{
   pickerNote=""; inquiry="";
   pickerQuestions[step].choices.forEach(([label],i)=>{
    const button=document.createElement("button");button.type="button";button.className="btn secondary";button.textContent=label;
    button.onclick=()=>{if(!step)metric("picker_start");answers.push(i);renderPicker()};options.append(button);
   });
  }
  if(move){heading.focus({preventScroll:true});$(".picker").scrollIntoView({block:"start",behavior:motion?"smooth":"instant"})}
 }
 back.onclick=()=>{answers.pop();renderPicker()};$("[data-again]").onclick=()=>{answers.length=0;renderPicker()};renderPicker(false);
}const scrollState=()=>document.body.classList.toggle("scrolled",scrollY>10);if(scrollState(),addEventListener("scroll",scrollState,{passive:!0}),motion&&"IntersectionObserver"in window){const e=new IntersectionObserver(t=>{for(let n of t)n.isIntersecting&&(n.target.classList.add("reveal"),e.unobserve(n.target))},{rootMargin:"0px 0px -15px"});all(".story,.promo,.steps>div,.journal>a,.faq,.for").forEach(t=>e.observe(t))}
