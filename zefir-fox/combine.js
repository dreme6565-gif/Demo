"use strict";(()=>{const i=$("#mix"),L=$("[data-mix-open]"),I=$(".mix-list",i),E=$("[data-mix-next]",i),j=$("#mix-title"),S=$("[data-toggle-choices]",i),N=$(".mix-note textarea",i),P=setupWishes(i),R=$("#mix-message"),U=$("[data-copy-mix] span"),x={c:"Цвет",f:"Форма",b:"Вид цветов",k:"Композиция",s:"Размер",u:"Упаковка"},z=all("[data-messenger]",i).map(e=>({el:e,channel:e.dataset.messenger,base:e.href})),f=new Map,A=e=>[...e].map(n=>x[n]),D=e=>new Intl.ListFormat("ru").format(A(e).map(n=>n.toLowerCase()));let r=[],k=0;function T(entries){
 const url=new URL("izbrannoe/",siteBase);
 url.searchParams.set("idea",entries.map(({id,keys,variant})=>id+(variant===null?"":":"+variant)+(keys.size?"."+[...keys].join(""):"")).join("_"));
 return url.href;
}function q(value){
 const entries=new Map;
 for(const token of value.split("_",products.length+1)){
  const [key,details="",extra]=token.split(".");
  const [id,tier,unexpected]=key.split(":");
  const item=findProduct(id),variant=favoriteTier(item,tier!==undefined&&/^\d+$/.test(tier)?Number(tier):null);
  if(extra!==undefined||unexpected!==undefined||!item||entries.has(id)||(tier!==undefined&&variant===null)||details.length>Object.keys(x).length||[...details].some(c=>!Object.hasOwn(x,c)))return null;
  entries.set(id,{keys:new Set(details),variant});
 }
 return entries.size>=2?entries:null;
}function W(e){$("[data-personal]").hidden=!0;const n=$("[data-shared]");n.hidden=!1;const o=q(e),t=o?"Идея для букета":"Подборка недоступна";if($(".favourites h1").textContent=t,$(".favourites .crumb span").textContent=t,document.title=t+" — мастерская Татьяны Дубровской",$(".lead",n).textContent=o?"Эти работы выбрали для одной композиции. Под фотографиями отмечено, какие детали хочется сохранить.":"Проверьте, целиком ли скопирована ссылка, или попросите прислать подборку ещё раз.",!!o)for(const[id,{keys,variant}]of o){
 const card=$(`[data-saved] [data-id="${id}"]`),article=document.createElement("article"),item=findProduct(id);
 article.className="idea-work";
 const title=document.createElement("h2");
 title.append($("h3 a",card).cloneNode(true));
 article.append($(".image",card).cloneNode(true),title);
 for(const link of all("a[href]",article))link.href=setVariantParam(new URL(link.href),variant).href;
 const details=document.createElement("p");
 details.textContent=[variant===null?"":item.tiers[variant][0],keys.size?A(keys).join(" · "):"Детали обсудим с мастером"].filter(Boolean).join(" · ");
 article.append(details);
 $("[data-idea-list]").append(article);
}}const _=new URLSearchParams(location.search).get("idea");if(_!==null){W(_);return}const w=()=>{
 const favorites=readFavorites();
 return r.filter(id=>f.get(id).on).map(id=>({id,keys:f.get(id).keys,variant:favorites.get(id)??null}));
};function B(){const e=w().length;E.disabled=e<2,$("[data-mix-count]",i).textContent=e<2?"Выберите минимум две работы":`Выбрано ${e} из ${r.length}`,S.textContent=e===r.length?"Снять выбор со всех работ":"Выбрать все работы",$(".mix-tools",i).hidden=r.length<4}function sampleName(id,variant){
 const item=findProduct(id);
 return item.name+(variant===null?"":" · "+item.tiers[variant][0]);
}
function G(e){const n=findProduct(e),o=f.get(e),t=document.createElement("section");t.className="mix-item",t.dataset.work=e;const a=document.createElement("label");a.className="mix-select";const s=document.createElement("input");s.type="checkbox",s.checked=o.on;const l=document.createElement("img");l.alt="",l.width=l.height=112,l.src=root+(n.preview||"images/catalog/"+n.img+"-sm.webp"),l.loading="lazy";const p=document.createElement("span");p.textContent=sampleName(e,readFavorites().get(e)??null),a.append(l,p,s);const c=document.createElement("div");c.className="mix-details",c.setAttribute("role","group"),c.setAttribute("aria-label","Что взять из работы «"+n.name+"»");for(const[d,v]of Object.entries(x)){const m=document.createElement("button");m.type="button",m.textContent=v,m.dataset.detail=d,m.setAttribute("aria-pressed",String(o.keys.has(d))),m.onclick=()=>{o.keys.has(d)?o.keys.delete(d):o.keys.add(d),m.setAttribute("aria-pressed",String(o.keys.has(d)))},c.append(m)}const u=()=>{t.classList.toggle("omitted",!s.checked),all("button",c).forEach(d=>d.disabled=!s.checked)};return s.onchange=()=>{o.on=s.checked,u(),B()},u(),t.append(a,c),t}function y(){I.replaceChildren(...r.map(G)),B()}let lastFavorites="";
function H(e){
 const signature=JSON.stringify([...readFavorites()]);
 if(signature===lastFavorites)return;
 lastFavorites=signature;
 if(e.length===r.length&&e.every((t,a)=>r[a]===t)){if(i.open)y();return;}const n=r;r=e;for(const t of n)r.includes(t)||f.delete(t);for(const t of e)f.has(t)||f.set(t,{on:!0,keys:new Set});e.length||(N.value="",P.reset());const o=$(".mix-prompt");if(o.hidden=!e.length,$(".more-saved",$("[data-personal]")).hidden=!e.length,L.hidden=e.length<2,$("a",o).hidden=e.length>=2,$("[data-mix-hint]").textContent=e.length<2?"Сохраните ещё одну работу, чтобы взять цвет от одного букета, а форму — от другого.":"Выберите цвет, форму или упаковку у разных работ. Татьяна получит ваши пожелания и примеры в одном сообщении.",i.open){if(e.length<2){i.close();return}y(),b(!1)}}S.onclick=()=>{const e=w().length!==r.length;for(const n of r)f.get(n).on=e;y()};function b(e){e&&(k=$(".mix-body",i).scrollTop),$("[data-edit]").hidden=$("[data-edit-actions]").hidden=e,$("[data-preview]").hidden=$("[data-send]").hidden=!e,j.textContent=e?"Сообщение Татьяне":"Ваш букет",j.focus({preventScroll:!0}),$(".mix-body",i).scrollTop=e?0:k}L.onclick=()=>{r.length<2||(y(),k=0,i.showModal(),b(!1),metric("mix_start"))},$("[data-edit-again]").onclick=()=>b(!1);function J(){const e=w();if(e.length<2)return;const n="Здравствуйте, Татьяна! Хочу объединить детали нескольких ваших работ в одном букете.",o=e.map(({id:h,keys:g,variant},K)=>`${K+1}. ${sampleName(h,variant)}${g.size?" — "+D(g):""}`),t=T(e),a=location.protocol!=="file:",s=[P.text(),N.value.trim()].filter(Boolean).join(`

`),l="Подскажите, получится ли так сделать и сколько будет стоить такой букет?",c=(h=>[n,h,s,a?`Моя подборка с фотографиями
`+t:"",l].filter(Boolean).join(`

`))(o.join(`
`)),u=z.filter(h=>["telegram","whatsapp"].includes(h.channel)),d=h=>u.some(g=>draftURL(g.base,h).length>maxDraftLength),v=["Здравствуйте, Татьяна! Можно собрать один букет по этим примерам?",t,s,"Сколько он будет стоить?"].filter(Boolean).join(`

`),m=a&&d(c)?v:c,F=!d(m);R.textContent=c,U.textContent="Скопировать текст";const M=$("[data-view-mix]");M.hidden=!a;const C=new URL(location.href);C.search=new URL(t).search,C.hash="",M.href=C.href;for(const{el:h,base:g}of u)h.href=F?draftURL(g,m):g;const O=u.map(h=>h.el.textContent.trim()).join(" и ");$("[data-chat-tip]").textContent=F&&u.length?`${m===c?"В "+O+" откроется черновик.":"В "+O+" откроется короткий черновик со ссылкой на все примеры."} Для других чатов скопируйте текст. Отправку подтверждаете вы.`:"Скопируйте текст и вставьте его в переписку с Татьяной. Сообщение не отправляется автоматически.",b(!0),metric("mix_preview")}E.onclick=J,$("[data-copy-mix]").onclick=()=>copyDraft(R,U,"combined");
for (const { el, channel } of z) el.addEventListener("click", () => {
 metric("mix_" + channel);
 if (channel === "vk") {
  void copyDraft(R, $("[data-chat-tip]", i), "combined", { fromChat: true });
 }
});
document.addEventListener("favoriteschange",e=>H(e.detail)),renderFavorites()})();
