import {pickupSlots,pickupValue} from './schedule.js?v=11';
import {groupsOf,visible,normalize,priceOf,cartTotal,safeText as esc} from './core.js?v=11';
import {phrases,categoryTranslations,namesEN,optionEN} from './i18n.js?v=11';

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('ce-'+k))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem('ce-'+k,JSON.stringify(v))}catch{}};
const icons={arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',up:'<path d="M5 19 19 5M5 5h14v14"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',bag:'<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',check:'<path d="m5 12 4 4L19 6"/>',cup:'<path d="M4 8h13v8a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h2a3 3 0 1 1 0 6h-2M7 2v3m5-3v3"/>',chevron:'<path d="m8 5 7 7-7 7"/>',back:'<path d="M20 12H5m6-6-6 6 6 6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',qr:'<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h3v3h-3zm3 3h3v3h-3zM12 3v9H3m9 3v6m3-9h6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]||icons.cup}</svg>`;
let lang=read('lang','ru');if(lang==='tr'){lang='en';write('lang','en');}if(!['ru','en','crh'].includes(lang))lang='ru';
let theme=read('theme','light');document.documentElement.dataset.theme=theme;
const li=()=>({ru:0,en:1,crh:2}[lang]);
const t=k=>phrases[k]?.[li()]||phrases[k]?.[0]||k;
const ui=(ru,en)=>lang==='en'?en:ru;
const ct=c=>lang==='ru'?c:(categoryTranslations[c]?.[lang==='en'?0:1]||c);
const pn=p=>{
 if(lang==='ru')return p.name;
 if(lang==='en') {return namesEN[p.name]||p.name;}
 const m={'Чай чёрный':'Къара чай','Чай зелёный':'Ешиль чай','Чай травяной':'От чайы','Чай жасмин':'Ясемен чайы','Чай чёрный с бергамотом':'Бергамотлы къара чай','Кофе в турке':'Джезведе къаве','Фреш апельсин':'Тазе портакъал суву','Фреш грейпфрут':'Тазе грейпфрут суву','Фисташковый капучино':'Фыстыкълы капучино','Мини-кюнефе с мороженым':'Дондурмалы мини-кюнефе','Английский завтрак':'Инглиз саба ашы','Шакшука с сыром фета':'Фета пенирли шакшука','Аффогато фисташковый':'Фыстыкълы аффогато','Аффогато шоколадный':'Шоколадлы аффогато','Аффогато малиновый':'Агъач джилекли аффогато'};
 return m[p.name]||p.name;
};
const label=o=>lang==='ru'?(o.ru||''):lang==='en'?(o.en||optionEN[o.ru]||localLabel(o.ru||'')):(o.crh||o.ru||'');
const localLabel=s=>lang==='en'?(optionEN[s]||namesEN[s]||s.replaceAll(' мл',' ml').replaceAll(' г',' g')):s;
const money=n=>`${new Intl.NumberFormat(lang==='en'?'en-GB':'ru-RU').format(n)} ₽`;
const venues=[
 {id:'adalet',name:'Адалет, 4',latin:'Adalet, 4',city:'city',photo:21,kitchen:[],position:'left'},
 {id:'gorkogo',name:'Горького, 6',latin:'Gorkogo, 6',city:'city',photo:22,kitchen:[25,26,27],position:'right'},
 {id:'october',name:'60 лет Октября, 24 б',latin:'60 let Oktyabrya, 24 b',city:'city',photo:24,kitchen:[17],position:'right'},
 {id:'ak-kaya',name:'Акъ-Къая, 2А',latin:'Aq Qaya, 2A',city:'city',photo:20,kitchen:[],position:'left'},
 {id:'bakhchisaray',name:'Фрунзе, 39',latin:'Frunze, 39',city:'bakh',photo:23,kitchen:[19,18],position:'left'}
];
const vn=v=>lang==='en'?v.latin:v.name;
let venueId=read('venue','adalet');if(!venues.some(v=>v.id===venueId))venueId='adalet';
const venue=()=>venues.find(v=>v.id===venueId);
let catalog,common,options,category='all',search='',limit=18,cityFilter='all';
let carts=read('carts',{}),edits=read('edits',{}),profile=read('profile',null),orders=read('orders',[]);
if(!carts||Array.isArray(carts)||typeof carts!=='object')carts={};
if(!Array.isArray(orders))orders=[];
const cart=()=>Array.isArray(carts[venueId])?carts[venueId]:[];
const withEdit=(p,v)=>{const e=edits[v]?.[p.id];if(!e)return p;return {...p,available:e.visible??p.available, ...(Number.isFinite(e.price)&&p.variants?.length===1?{price:e.price,variants:[{...p.variants[0],price:e.price}]}:{})}};
function allFor(v=venueId){return (v==='adalet'?catalog.items:[...common.items,...(common.kitchens[v]||[])]).map(p=>withEdit(p,v))}
const lookup=(id,v=venueId)=>allFor(v).find(p=>p.id===id);
const total=()=>cartTotal(cart(),lookup,options);
const count=()=>cart().reduce((n,c)=>n+c.qty,0);
const photo=(p,cls='')=>p.imageFrame?`<svg class="product-frame ${cls}" viewBox="${p.imageFrame.x} ${p.imageFrame.y} ${p.imageFrame.width} ${p.imageFrame.height}" role="img" aria-label="${esc(pn(p))}"><image href="${esc(p.image)}" width="${p.imageFrame.sourceWidth}" height="${p.imageFrame.sourceHeight}"/></svg>`:p.image?`<img class="${cls}" src="${esc(p.image)}" alt="${esc(pn(p))}" loading="lazy">`:`<span class="no-photo"><img src="/assets/brand.webp" alt=""><small>${t('photoSoon')}</small></span>`;
const crop=(v,extra='')=>`<div class="cafe-crop ${v.position} ${extra}"><img src="/assets/material-${v.photo}.jpg" alt="${t('photos')}: ${esc(vn(v))}" loading="lazy"></div>`;
let favorites=read('favorites',[]);if(!Array.isArray(favorites))favorites=[];
let toastTimer;
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3000)}
const dialog=$('#dialog');
function openDialog(html,cls='dialog-small'){dialog.className=cls;dialog.innerHTML=html;if(!dialog.open)dialog.showModal();}
function closeDialog(){dialog.close();dialog.innerHTML='';activeConfig=null;}
function dialogHead(title){return `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-btn" data-action="close" aria-label="${t('close')}">${icon('close')}</button></div>`}
dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog()}});
dialog.addEventListener('cancel',()=>{activeConfig=null});

function header(){
 const route=location.hash.split('?')[0];
 $('#header').innerHTML=`<div class="header-inner wrap"><a class="brand-link" href="#home" aria-label="COFFEE EAST — ${t('home')}"><img src="/assets/brand.webp" alt="COFFEE EAST"></a><nav class="nav" aria-label="${t('navigate')}">${['menu','cafes','about'].map(x=>`<a href="#${x}" class="${route==='#'+x?'active':''}">${t(x)}</a>`).join('')}<button class="demo-badge" data-action="demo">${t('demo')}</button></nav><div class="header-tools"><button class="location-btn" data-action="choose-venue">${icon('pin')}<span><small>${t('yourCafe')}</small>${esc(vn(venue()))}</span></button><select class="lang-select" id="language" aria-label="${t('language')}"><option value="ru" ${lang==='ru'?'selected':''}>RU</option><option value="en" ${lang==='en'?'selected':''}>EN</option><option value="crh" ${lang==='crh'?'selected':''}>QIR</option></select><button class="icon-btn" data-action="theme" aria-label="${t('theme')}">${icon('sun')}</button><button class="icon-btn" data-action="profile" aria-label="${profile?t('profile'):t('login')}">${icon('user')}</button><button class="cart-btn" data-action="cart" aria-label="${t('cart')}, ${count()}">${icon('bag')}<span class="cart-word">${t('cart')}</span><span class="count">${count()}</span></button><button class="burger" data-action="nav" aria-label="${t('menu')}" aria-expanded="false">${icon('menu')}</button></div></div><nav class="mobile-nav" aria-label="${t('navigate')}">${['home','menu','cafes','about'].map(x=>`<a href="#${x}">${t(x)}</a>`).join('')}<button data-action="choose-venue">${icon('pin')} ${esc(vn(venue()))}</button><button data-action="profile">${icon('user')} ${profile?t('profile'):t('login')}</button><div class="mobile-extra"><button data-action="theme">${icon('sun')} ${t('theme')}</button><button class="demo-badge" data-action="demo">${t('demo')}</button></div></nav>`;
 const shortcut=$('#floating-cart');
 shortcut.setAttribute('aria-label',`${t('cart')}, ${count()}`);
 $('.vinyl-count',shortcut).textContent=count();
 $('.vinyl-label',shortcut).textContent=t('cart');
 document.documentElement.lang=lang;
}
function footer(){
 $('#footer').innerHTML=`<div class="wrap"><div class="footer-top"><div><a href="#home" class="footer-brand">COFFEE EAST</a><p>${t('footerBody')}</p></div><div><h3>${t('navigate')}</h3><div class="footer-links"><a href="#menu">${t('menu')}</a><a href="#cafes">${t('cafes')}</a><a href="#about">${t('about')}</a></div></div><div><h3>${t('forYou')}</h3><div class="footer-links"><button data-action="profile">${t('profile')}</button><button data-action="qr">${t('qr')}</button><button data-action="demo">${t('demoInfo')}</button></div></div></div><nav class="legal-links" aria-label="${ui('Документы','Documents')}"><a href="/offer.html">${ui('Публичная оферта','Public offer (Russian)')}</a><a href="/privacy.html">${ui('Политика конфиденциальности','Privacy policy (Russian)')}</a><a href="/terms.html">${ui('Пользовательское соглашение','Terms of use (Russian)')}</a><a href="/contacts.html">${ui('Контакты','Contacts')}</a></nav><div class="footer-bottom"><span>© ${new Date().getFullYear()} COFFEE EAST</span><span>${t('footerDemo')}</span><a href="#editor">${t('editor')} ${icon('up')}</a></div></div>`;
}
function productCard(p,i=0){
 const variants=p.variants?.map(v=>v.label)||[...new Set((groupsOf(p).find(g=>g.slug==='variant')?.choiceAxes||[]).find(a=>a.kind==='volume')?.options.map(o=>label(o.label))||[])];
 const minPrice=p.variants?Math.min(...p.variants.map(v=>v.price)):p.price;
 return `<article class="product"><button class="product-visual" data-product="${p.id}" aria-label="${esc(pn(p))} — ${t('customize')}">${photo(p)}${i===0&&p.name==='Капучино'?`<span class="tag">${t('yourRitual')}</span>`:''}</button><div class="product-text"><div><h3><button data-product="${p.id}" style="padding:0;text-align:left">${esc(pn(p))}</button></h3><p>${variants.length?esc(variants.map(localLabel).slice(0,4).join(' / ')):esc(ct(p.category))}</p></div></div><div class="product-bottom"><span class="product-price">${(p.variants?.length>1||groupsOf(p).length)?`<small>${t('from')}</small> `:''}${money(minPrice)}</span><button class="add-btn" data-product="${p.id}" aria-label="${t('add')}: ${esc(pn(p))}">${icon('plus')}</button></div></article>`;
}
function pageHead(title,subtitle='',eye=''){return `<section class="page-head brand-backdrop"><div class="wrap"><div class="breadcrumbs"><a href="#home">${t('home')}</a><span>/</span><span>${title}</span></div>${eye?`<div class="eyebrow">${eye}</div>`:''}<h1>${title}</h1>${subtitle?`<p class="intro">${subtitle}</p>`:''}</div></section>`}
function home(){
 const featured=['Капучино','Латте','Флэт-уайт','Раф'].map(n=>allFor().find(p=>p.name===n&&p.available)).filter(Boolean);
 const cap=allFor().find(p=>p.name==='Капучино');
 return `<section class="hero"><div class="wrap"><div class="hero-copy"><div class="eyebrow">${t('heroLabel')}</div><h1>${t('hero1')}<br><span>${t('hero2')}</span><br>${t('hero3')}</h1><p>${t('heroBody')}</p><div class="hero-actions"><a class="btn" href="#menu">${t('openMenu')}${icon('arrow')}</a><a class="link-arrow" href="#cafes">${t('near')}${icon('up')}</a></div><div class="hero-subline">${icon('pin')}${t('fivePlaces')}</div></div><div class="hero-art"><img class="hero-photo" src="/assets/coffee-east-original-cappuccino-20261026-cc42029f-large.webp" alt="Капучино COFFEE EAST" fetchpriority="high"><div class="hero-label"><span>COFFEE & PEOPLE</span><span>KNOW YOUR DIRECTION</span></div>${cap?`<div class="hero-note"><small>${t('yourRitual')}</small><strong>${esc(pn(cap))}</strong><button data-product="${cap.id}">${t('customize')}${icon('up')}</button></div>`:''}</div></div></section><div class="pattern-strip" aria-hidden="true"></div><div class="ticker"><div class="wrap ticker-inner"><span>${t('ticker1')}</span><span class="ticker-star">✳</span><span>KNOW YOUR DIRECTION</span><span class="ticker-star">✳</span><span>${t('ticker2')}</span><span class="ticker-star">✳</span><span>${t('ticker3')}</span></div></div><section class="section wrap"><div class="section-head"><div><div class="eyebrow">${t('everyDay')}</div><h2>${t('favorites')}</h2></div><a href="#menu" class="link-arrow">${t('allMenu')}${icon('arrow')}</a></div><div class="product-grid">${featured.map(productCard).join('')}</div><p class="featured-note">${esc(vn(venue()))} · ${t('sourceShort')}</p></section><section class="wrap"><div class="story-grid">${crop(venues[1],'bottom')}<div class="story-copy"><div class="eyebrow">${t('storyLabel')}</div><h2>${t('storyTitle')}</h2><p>${t('storyBody')}</p><a class="link-arrow" href="#about">${t('aboutMore')}${icon('arrow')}</a></div></div></section><section class="section wrap"><div class="section-head"><div><div class="eyebrow">${t('ourPlaces')}</div><h2>${t('meetAt')}</h2></div><a class="link-arrow" href="#cafes">${t('allCafes')}${icon('arrow')}</a></div><div class="cafe-teasers">${[venues[1],venues[0],venues[4]].map(v=>`<a class="cafe-teaser" href="#cafe/${v.id}">${crop(v)}<div class="cafe-teaser-title"><h3>${esc(vn(v))}</h3>${icon('up')}</div><small>${t(v.city)}</small></a>`).join('')}</div></section><section class="join-band"><div class="wrap"><h2>${t('join')}</h2><a href="#cafes" class="icon-btn" aria-label="${t('chooseCafe')}">${icon('up')}</a></div></section>`;
}
function menu(){
 const data=allFor().filter(p=>p.available);
 const cats=[...new Set(data.map(p=>p.category))];if(category!=='all'&&!cats.includes(category))category='all';
 return `${pageHead(t('menu'),t('menuIntro'),'COFFEE EAST')}<div class="wrap"><div class="venue-banner">${icon('pin')}<div><strong>${t('yourCafe')}: ${esc(vn(venue()))}</strong><small>${t(venue().city)} · ${t('sourceShort')}</small></div><button data-action="choose-venue">${t('change')}</button></div><div class="catalog-layout"><aside class="catalog-side"><nav class="category-list" aria-label="${t('menu')}"><button class="category-btn ${category==='all'?'active':''}" data-category="all">${t('all')}<span>${data.length}</span></button>${cats.map(c=>`<button class="category-btn ${category===c?'active':''}" data-category="${esc(c)}">${esc(ct(c))}<span>${data.filter(p=>p.category===c).length}</span></button>`).join('')}</nav></aside><div class="catalog-main"><div class="catalog-toolbar"><label class="searchbox">${icon('search')}<span class="sr">${t('search')}</span><input id="search" type="search" placeholder="${t('search')}" value="${esc(search)}" autocomplete="off"></label><button class="pill" data-action="favorites">♡ ${t('favoritesTitle')}</button><span class="result-count" id="result-count"></span></div><div id="results"></div><p class="source-note">${t('menuSource')} ${venueId==='adalet'?t('archiveSource'):t('photosSource')} ${['adalet','ak-kaya'].includes(venueId)?t('kitchenUnknown'):''}<br><button class="btn text" data-action="source-sheets">${t('menuOriginals')} ${icon('up')}</button></p></div></div></div>`;
}
function renderResults(){
 const filtered=allFor().filter(p=>p.available&&(category==='all'||p.category===category)&&(`${p.name} ${pn(p)} ${ct(p.category)} ${p.description||''}`.toLowerCase().includes(search.trim().toLowerCase())));
 const n=filtered.length;const noun=lang==='ru'?(n%100>=11&&n%100<=14?'позиций':n%10===1?'позиция':n%10>=2&&n%10<=4?'позиции':'позиций'):t('positions');$('#result-count').textContent=`${n} ${noun}`;
 $('#results').innerHTML=filtered.length?`${category!=='all'?`<h2 class="category-breadcrumb">${esc(ct(category))}</h2>`:''}<div class="catalog-grid">${filtered.slice(0,limit).map(productCard).join('')}</div>${filtered.length>limit?`<div class="pagination"><button class="btn secondary" data-action="more">${t('showMore')} ${icon('plus')}</button></div>`:''}`:`<div class="empty">${icon('search')}<h2>${t('nothing')}</h2><p>${t('searchHint')}</p><button class="btn secondary" data-action="reset-search">${t('reset')}</button></div>`;
}
function cafes(){return `${pageHead(t('cafes'),t('cafeIntro'),t('ourPlaces'))}<div class="wrap"><div class="filter-line">${['all','city','bakh'].map(c=>`<button class="pill ${cityFilter===c?'active':''}" data-city="${c}">${t(c)}</button>`).join('')}</div><div class="venues-list">${venues.filter(v=>cityFilter==='all'||v.city===cityFilter).map(v=>`<article class="venue-card"><a href="#cafe/${v.id}">${crop(v)}<h2>${esc(vn(v))}</h2></a><p>${t(v.city)}</p><div class="venue-card-actions"><a class="link-arrow" href="#cafe/${v.id}">${t('details')}${icon('arrow')}</a><button class="link-arrow" data-select-venue="${v.id}">${t('cafeMenu')}${icon('up')}</button></div></article>`).join('')}</div></div>`}
const mapLink=v=>'https://yandex.ru/maps/?text='+encodeURIComponent(`COFFEE EAST, ${v.city==='bakh'?'Бахчисарай':'Симферополь'}, ${v.name}`);
function cafePage(v){return `${pageHead(esc(vn(v)),t(v.city),t('cafes'))}<section class="wrap venue-detail"><img src="/assets/material-${v.photo}.jpg" alt="${t('photos')}: ${esc(vn(v))}"><div class="venue-details-copy"><div class="eyebrow">KNOW YOUR DIRECTION</div><h2>COFFEE EAST</h2><div class="detail-row"><small>${t('address')}</small><strong>${t(v.city)}, ${esc(vn(v))}</strong></div><div class="detail-row"><small>${t('hours')}</small><strong>${t('hoursNote')}</strong></div><div class="detail-actions"><button class="btn" data-select-venue="${v.id}">${t('cafeMenu')}${icon('arrow')}</button><a class="btn secondary" href="${mapLink(v)}" target="_blank" rel="noopener noreferrer">${t('route')}${icon('up')}</a></div><div class="detail-actions"><button class="btn text" data-qr-venue="${v.id}">${icon('qr')}${t('qr')}</button></div><p class="small muted" style="margin-top:25px">${t('sourceShort')}</p>${v.kitchen.length?`<div class="detail-row" style="margin-top:25px"><small>${t('menuOriginals')}</small><div class="photo-sheets">${v.kitchen.map(n=>`<button data-sheet="${n}" aria-label="${t('menuOriginals')} ${n}"><img src="/assets/material-${n}.jpg" alt="${t('menuOriginals')}" loading="lazy"></button>`).join('')}</div></div>`:''}</div></section>`}
function about(){return `${pageHead(t('about'),'',t('storyLabel'))}<section class="wrap"><p class="about-text">${t('aboutIntro')}</p><div class="about-image-grid">${crop(venues[0])}${crop(venues[3],'bottom')}${crop(venues[1],'bottom')}</div><p class="about-callout">${t('aboutCallout')}</p><div style="text-align:center;padding-bottom:70px"><a href="#cafes" class="btn">${t('chooseCafe')}${icon('arrow')}</a></div></section>`}
function render(scroll=true){
 if(!catalog)return;
 const hash=(location.hash||'#home').slice(1),[path,params]=hash.split('?');
 if(params){const v=new URLSearchParams(params).get('venue');if(venues.some(x=>x.id===v)){venueId=v;write('venue',v)}}
 header();footer();let html;
 if(path==='home'||!path)html=home();else if(path==='menu')html=menu();else if(path==='cafes')html=cafes();else if(path==='about')html=about();else if(path==='editor')html=editor();else if(path.startsWith('cafe/')&&venues.some(v=>v.id===path.slice(5)))html=cafePage(venues.find(v=>v.id===path.slice(5)));else html=`${pageHead(t('notFound'))}<div class="empty"><p>${t('notFoundBody')}</p><a href="#home" class="btn">${t('backHome')}</a></div>`;
 $('#main').innerHTML=html;if(path==='menu')renderResults();
 if(scroll)window.scrollTo({top:0,behavior:'instant'});
 document.title=`${path==='menu'?t('menu'):path==='cafes'?t('cafes'):path==='about'?t('about'):'COFFEE & PEOPLE'} · COFFEE EAST`;
}
function chooseVenue(){openDialog(dialogHead(t('selectCafeTitle'))+`<div class="dialog-content"><p class="note">${t('selectCafeNote')}</p><div class="venue-options">${venues.map(v=>`<button class="venue-option ${venueId===v.id?'active':''}" data-select-venue="${v.id}">${icon('pin')}<span><strong>${esc(vn(v))}</strong><small>${t(v.city)}</small></span>${icon(venueId===v.id?'check':'chevron')}</button>`).join('')}</div></div>`)}
function applyVenue(id){const target=location.hash.startsWith('#editor')?'editor':'menu';venueId=id;write('venue',id);category='all';search='';limit=18;closeDialog();history.replaceState(null,'',`#${target}?venue=${id}`);render();}
let entryBusy=false;
function entryLock(locked){
 document.body.classList.toggle('entry-active',locked);
 for(const id of ['header','main','footer','floating-cart'])$('#'+id).inert=locked;
}
function showWelcome(){
 entryLock(true);
 $('#entry-screen').innerHTML=`<div class="entry-content"><div class="entry-symbol">${icon('pin')}</div><h1 id="entry-title" tabindex="-1">${t('entryTitle')}</h1><p>${t('entryNote')}</p><div class="entry-venues">${venues.map(v=>`<button data-select-venue="${v.id}"><span><strong>${esc(vn(v))}</strong><small>${t(v.city)}</small></span>${icon('chevron')}</button>`).join('')}</div></div>`;
 $('#entry-title').focus({preventScroll:true});
}
async function selectVenue(id){
 if(entryBusy||!venues.some(v=>v.id===id))return;
 entryBusy=true;closeDialog();entryLock(true);
 const screen=$('#entry-screen'),started=performance.now();
 screen.hidden=false;screen.className='entry-screen entry-splash';
 screen.innerHTML=`<div class="splash-stage"><div class="splash-wordmark"><img src="/assets/splash-east.png" alt="EAST" width="520" height="520"></div><div class="splash-record" aria-hidden="true"><span class="vinyl-disc"><img src="/assets/cart-vinyl.png" alt="" width="180" height="180"></span></div><h1 class="sr" id="entry-title">${t('entryLoading')}</h1><p class="splash-status" role="status">${t('entryLoading')}</p><p class="splash-address">${esc(vn(venues.find(v=>v.id===id)))}</p></div>`;
 screen.setAttribute('tabindex','-1');screen.focus({preventScroll:true});
 const ready=await contentReady;
 if(!ready){screen.className='entry-screen';screen.innerHTML=`<div class="entry-content"><h1 id="entry-title">${t('loadError')}</h1><button class="btn" data-action="retry-entry">${t('refresh')}</button></div>`;entryBusy=false;return;}
 applyVenue(id);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,(reduced?250:2800)-(performance.now()-started))));
 screen.hidden=true;entryLock(false);entryBusy=false;$('#main').focus({preventScroll:true});
}

let activeConfig=null;
function openProduct(id,editIndex=null){
 const p=lookup(id);if(!p||!p.available)return;
 const old=editIndex!==null?cart()[editIndex]:null;
 activeConfig={id,editIndex,variant:old?.variant||0,selections:normalize(p,old?.selections||{},options),note:old?.note||''};
 renderCustomizer();
}
const groupKey={variant:'sizeRecipe',milk:'milkType','extra-shot':'strength',syrup:'syrup',topping:'topping',tapioca:'balls',sugar:'sugar',ice:'ice',extras:'balls',serving:'serving'};
function optionText(o){return label(o.label||{})}
function groupUI(g,p){
 const sel=activeConfig.selections[g.slug]||[],refs=g.optionRefs.filter(id=>options[id]);
 if(g.slug==='variant'&&g.choiceAxes?.length){
   const selected=options[sel[0]];return `<div class="config-group"><h3>${t('sizeRecipe')}</h3>${[...g.choiceAxes].sort((a,b)=>((a.kind==='volume'?-1:a.priority??0)-(b.kind==='volume'?-1:b.priority??0))).map(axis=>`<fieldset><legend>${axis.slug==='size'?t('size'):axis.slug==='grain'?t('grain'):axis.slug==='milk'?t('milk'):esc(label(axis.label))}</legend><div class="choices">${axis.options.map(o=>{
      const available=refs.some(id=>options[id].choices?.[axis.slug]===o.slug);
      return `<button class="choice no-image ${selected?.choices?.[axis.slug]===o.slug?'selected':''}" data-axis="${esc(axis.slug)}" data-axis-value="${esc(o.slug)}" aria-pressed="${selected?.choices?.[axis.slug]===o.slug}" ${!available?'disabled':''}>${esc(localLabel(label(o.label)))}</button>`}).join('')}</div></fieldset>`).join('')}</div>`;
 }
 const title=t(groupKey[g.slug]||'')||label(g.label);
 if(refs.length>14){return `<div class="config-group"><label for="group-${esc(g.slug)}"><strong>${esc(title)}</strong></label><small>${g.maxSelections>1?`${t('chooseUpTo')} ${g.maxSelections}`:t('optional')}</small><div class="choices">${sel.map(id=>`<button class="choice selected" data-choice-group="${g.slug}" data-choice="${id}" aria-label="${t('remove')}: ${esc(optionText(options[id]))}">${esc(optionText(options[id]))} ${icon('close')}</button>`).join('')}</div><select id="group-${esc(g.slug)}" data-group-select="${esc(g.slug)}"><option value="">${sel.length?t('add'):t('without')}</option>${refs.filter(id=>!sel.includes(id)).map(id=>`<option value="${id}">${esc(optionText(options[id]))}${g.pricingMode==='delta'&&options[id].priceDelta?' +'+money(options[id].priceDelta):''}</option>`).join('')}</select></div>`}
 return `<div class="config-group"><h3>${esc(title)}</h3>${g.maxSelections>1?`<small>${t('chooseUpTo')} ${g.maxSelections}</small>`:''}<div class="choices">${!g.required&&!(g.minSelections>0)&&g.slug!=='sugar'?`<button class="choice no-image ${!sel.length?'selected':''}" data-choice-group="${g.slug}" data-choice="" aria-pressed="${!sel.length}">${t('without')}</button>`:''}${refs.map(id=>{const o=options[id];const cost=g.pricingMode==='free'?0:o.priceDelta;return `<button class="choice ${sel.includes(id)?'selected':''} ${!o.iconUrl?'no-image':''}" data-choice-group="${g.slug}" data-choice="${id}" aria-pressed="${sel.includes(id)}">${o.iconUrl?`<img src="${o.iconUrl}" alt="" loading="lazy">`:''}<span>${esc(optionText(o))}${cost?`<small>${g.pricingMode==='absolute'?'':'+'}${money(cost)}</small>`:''}</span></button>`}).join('')}</div></div>`;
}
function renderCustomizer(keepScroll=false){
 if(!activeConfig)return;const p=lookup(activeConfig.id);const scroll=$('.customizer',dialog)?.scrollTop||0;
 const {variant,selections}=activeConfig;
 const desc=lang==='ru'?p.description:'';
 const groups=groupsOf(p).filter(g=>visible(g,selections));
 const choices=(p.variants?`<div class="config-group"><h3>${t('sizeRecipe')}</h3><div class="choices">${p.variants.map((v,i)=>`<button class="choice ${variant===i?'selected':''}" data-variant="${i}" aria-pressed="${variant===i}"><span>${esc(localLabel(v.label))}<small>${money(v.price)}</small></span></button>`).join('')}</div>`:'')+groups.map(g=>groupUI(g,p)).join('');
 openDialog(`<button class="icon-btn dialog-close" data-action="close" aria-label="${t('close')}">${icon('close')}</button><div class="customizer"><div class="customizer-photo">${photo(p)}</div><div class="customizer-main"><div class="eyebrow">${esc(ct(p.category))} · ${esc(vn(venue()))}</div><h2 id="dialog-title">${esc(pn(p))}</h2>${desc?`<p class="description">${esc(desc)}</p>`:''}${p.allergens?.length?`<p class="note">${t('allergens')}: ${esc(p.allergens.map(localLabel).join(', '))}</p>`:''}${choices}<label class="field">${t('comment')}<textarea id="product-note" maxlength="200" placeholder="${t('commentHint')}">${esc(activeConfig.note)}</textarea></label><p class="demo-note">${t('demoPrice')}. ${t('sourceShort')}</p></div></div><div class="customizer-bottom"><button class="favorite-save" data-action="save-favorite" aria-pressed="${isFavorite()}">${isFavorite()?'♥':'♡'} ${isFavorite()?t('inFavorites'):t('saveFavorite')}</button><div><span class="price">${money(priceOf(p,selections,options,variant))}</span><small>${t('checkoutNote')}</small></div><button class="btn" data-action="add-product">${activeConfig.editIndex!==null?t('save'):t('add')}${icon('plus')}</button></div>`,'dialog-product');
 const scroller=$('.customizer',dialog);if(scroller)scroller.scrollTop=keepScroll?scroll:0;
}
function changeAxis(axis,value){
 const p=lookup(activeConfig.id),g=groupsOf(p).find(g=>g.slug==='variant');if(!g)return;
 const current=options[activeConfig.selections.variant?.[0]]?.choices||{};
 const candidates=g.optionRefs.filter(id=>options[id]?.choices?.[axis]===value);
 const score=id=>Object.entries(current).filter(([k,v])=>k!==axis&&options[id].choices[k]===v).length;
 candidates.sort((a,b)=>score(b)-score(a));if(!candidates.length)return;
 activeConfig.selections.variant=[candidates[0]];
 activeConfig.selections=normalize(p,activeConfig.selections,options);renderCustomizer(true);
}
function selectOption(slug,id){
 const p=lookup(activeConfig.id),g=groupsOf(p).find(g=>g.slug===slug);if(!g)return;
 let a=activeConfig.selections[slug]||[];
 if(!id)a=[];else if((g.maxSelections||1)===1)a=(a.includes(id)&&!(g.minSelections>0)&&!g.required)?[]:[id];else if(a.includes(id))a=a.filter(x=>x!==id);else if(a.length<(g.maxSelections||1))a=[...a,id];else{toast(t('maxSelected'));return}
 activeConfig.selections[slug]=a;activeConfig.selections=normalize(p,activeConfig.selections,options);renderCustomizer(true);
}
function persistCart(){write('carts',carts);header()}
function addProduct(){
 const p=lookup(activeConfig.id);if(!p?.available)return;
 const line={id:p.id,venue:venueId,variant:activeConfig.variant,selections:normalize(p,activeConfig.selections,options),note:activeConfig.note.trim(),qty:1};
 const lines=[...cart()];
 if(activeConfig.editIndex!==null){line.qty=lines[activeConfig.editIndex]?.qty||1;lines[activeConfig.editIndex]=line;}
 else{const key=x=>JSON.stringify([x.id,x.variant,x.selections,x.note]);const idx=lines.findIndex(x=>key(x)===key(line));if(idx>=0)lines[idx].qty=Math.min(20,lines[idx].qty+1);else lines.push(line);}
 const wasEdit=activeConfig.editIndex!==null;carts[venueId]=lines;persistCart();closeDialog();if(wasEdit)showCart();else toast(t('added'));
}
function lineOptions(line,p){
 const volume=p.variants?localLabel(p.variants[line.variant]?.label||''):'';
 return [volume,...groupsOf(p).filter(g=>visible(g,line.selections)).flatMap(g=>(line.selections[g.slug]||[]).map(id=>p.variants&&g.slug==='variant'?(g.choiceAxes||[]).map(a=>localLabel(label(a.options.find(o=>o.slug===options[id]?.choices?.[a.slug])?.label||{}))).filter(Boolean).join(' · '):optionText(options[id]||{})))].filter(Boolean).join(' · ');
}
let pickupChoices=read('pickup',{});
if(!pickupChoices||typeof pickupChoices!=='object'||Array.isArray(pickupChoices))pickupChoices={};
const pickupChoice=()=>pickupChoices[venueId]||{mode:'asap',day:'today',time:''};
function scheduleUI(){
 const p=pickupChoice(),slots=pickupSlots(p.day);
 return `<section class="pickup-section" id="pickup-section" aria-labelledby="pickup-title"><h3 id="pickup-title">${ui('Когда приготовить','When to prepare')}</h3><div class="inline-options"><label><input type="radio" name="pickup-mode" value="asap" ${p.mode==='asap'?'checked':''}> ${ui('Как можно скорее','As soon as possible')}</label><label><input type="radio" name="pickup-mode" value="scheduled" ${p.mode==='scheduled'?'checked':''}> ${ui('Ко времени','At a specific time')}</label></div>${p.mode==='scheduled'?`<div class="pickup-fields"><label class="field">${ui('День','Day')}<select id="pickup-day"><option value="today" ${p.day==='today'?'selected':''}>${ui('Сегодня','Today')}</option><option value="tomorrow" ${p.day==='tomorrow'?'selected':''}>${ui('Завтра','Tomorrow')}</option></select></label><label class="field">${ui('Время','Time')}<select id="pickup-time" required><option value="">${ui('Выберите время','Choose a time')}</option>${slots.map(time=>`<option value="${time}" ${p.time===time?'selected':''}>${time}</option>`).join('')}</select></label></div><p class="small muted">${slots.length?ui('Время кофейни: Симферополь (МСК). Часы выдачи: 08:00–22:00.','Café time: Simferopol (UTC+03). Pickup hours: 08:00–22:00.'):ui('На сегодня доступного времени нет. Выберите завтра.','No pickup times left today. Choose tomorrow.')}</p>`:''}</section>`;
}
function validPickup(){if(pickupValue(pickupChoice()))return true;toast(ui('Выберите доступные день и время приготовления','Choose an available pickup day and time'));$('#pickup-time')?.focus();return false;}
function pickupSummary(value){return value.mode==='asap'?ui('Как можно скорее','As soon as possible'):new Date(value.scheduledAt).toLocaleString(lang==='en'?'en-GB':'ru-RU',{timeZone:'Europe/Simferopol',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});}
function showCart(){
 carts[venueId]=cart().filter(l=>lookup(l.id)?.available);persistCart();const lines=cart();
 openDialog(dialogHead(t('cart'))+`<div class="dialog-content"><button class="venue-banner" data-action="choose-venue" style="margin:0;width:100%;text-align:left">${icon('pin')}<div><strong>${esc(vn(venue()))}</strong><small>${t(venue().city)}</small></div>${icon('chevron')}</button>${!lines.length?`<div class="empty">${icon('cup')}<h2>${t('emptyCart')}</h2><p>${t('emptyCartBody')}</p><button class="btn" data-action="go-menu">${t('openMenu')}${icon('arrow')}</button></div>`:`${lines.map((line,i)=>{const p=lookup(line.id);if(!p)return '';return `<article class="cart-item">${photo(p)}<div><h3>${esc(pn(p))}</h3><p>${esc(lineOptions(line,p))}</p>${line.note?`<p>${esc(line.note)}</p>`:''}<div class="cart-item-actions"><div class="qty"><button data-qty="${i}" data-delta="-1" aria-label="${t('remove')}">${icon('minus')}</button><span>${line.qty}</span><button data-qty="${i}" data-delta="1" aria-label="${t('add')}" ${line.qty>=20?'disabled':''}>${icon('plus')}</button></div><button data-edit-line="${i}">${t('edit')}</button><button data-remove-line="${i}">${t('remove')}</button></div></div><div class="cart-item-price">${money(priceOf(p,line.selections,options,line.variant)*line.qty)}</div></article>`}).join('')}${scheduleUI()}<div class="cart-footer"><div class="cart-summary"><span>${t('total')}</span><span>${money(total())}</span></div><button class="btn full" data-action="checkout">${t('checkout')}${icon('arrow')}</button><small>${t('checkoutNote')}</small></div>`}</div>`,'dialog-cart');
}
function checkout(){if(!validPickup())return;carts[venueId]=cart().filter(l=>lookup(l.id)?.available);persistCart();if(!cart().length){showCart();return;}openDialog(dialogHead(t('orderTitle'))+`<form id="checkout-form" class="dialog-content"><p class="note">${t('testOrderBody')}</p><div class="eyebrow">${esc(vn(venue()))}</div><div class="inline-options" style="margin-top:20px"><label><input type="radio" name="method" value="takeaway" checked> ${t('takeaway')}</label><label><input type="radio" name="method" value="inCafe"> ${t('inCafe')}</label></div><label class="field">${t('name')}<input name="name" placeholder="${t('nameHint')}" required maxlength="50" autocomplete="given-name"></label>${scheduleUI()}<label class="field">${ui('Телефон','Phone')}<input name="phone" type="tel" required minlength="10" maxlength="20" placeholder="+7 (978) 000-00-00" autocomplete="tel"></label><label class="field">${t('orderComment')}<textarea name="comment" maxlength="300"></textarea></label><div class="receipt">${cart().map(l=>{const p=lookup(l.id);return `<div class="receipt-row"><span>${esc(pn(p))} × ${l.qty}</span><strong>${money(priceOf(p,l.selections,options,l.variant)*l.qty)}</strong></div>`}).join('')}<div class="receipt-row" style="border-top:1px dashed var(--line);padding-top:14px"><strong>${t('total')}</strong><strong>${money(total())}</strong></div></div><div class="checkout-consents"><label><input type="checkbox" name="offer" required> ${ui('Я принимаю ','I accept the ')}<a href="/offer.html" target="_blank" rel="noopener">${ui('Публичную оферту','Public offer (Russian)')}</a>${ui(' и ознакомлен с ',' and have read the ')}<a href="/privacy.html" target="_blank" rel="noopener">${ui('Политикой конфиденциальности','Privacy policy (Russian)')}</a>.</label><label><input type="checkbox" name="personalConsent" required> ${ui('Я согласен на обработку моих персональных данных для оформления и исполнения заказа, связи по заказу и выдачи кассового чека.','I consent to the processing of my personal data to place and fulfill my order, contact me about it and issue a receipt.')}</label></div><button class="btn full" type="submit">${t('createTestOrder')}${icon('check')}</button></form>`,'dialog-cart')}
let databaseMode=false;
async function finishOrder(form){
 if(form.dataset.sending==='1')return;
 if(!form.reportValidity()||!validPickup())return;if(form.elements.phone.value.replace(/\D/g,'').length<10){toast(ui('Введите номер телефона','Enter your phone number'));form.elements.phone.focus();return;}const preparation=pickupValue(pickupChoice());
 const fields=new FormData(form),name=String(fields.get('name')||'').trim();if(!name){form.elements.name.focus();return}
 const order={id:'DEMO-'+Date.now().toString().slice(-6),date:new Date().toISOString(),venue:venueId,name,phone:String(fields.get('phone')||''),preparation,consents:{offer:true,personalData:true,documentRevision:'24.06.2026',acceptedAt:new Date().toISOString()},method:fields.get('method'),comment:String(fields.get('comment')||''),lines:structuredClone(cart()),total:total()};
 if(databaseMode){
  const button=form.querySelector('button[type=submit]');form.dataset.sending='1';button.disabled=true;
  try{
   const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(order)});
   const saved=await response.json();if(!response.ok)throw new Error(saved.error||'Ошибка сохранения');
   order.id=saved.id;order.total=saved.total;order.status=saved.status;
  }catch(err){toast(String(err.message||err));return;}
  finally{delete form.dataset.sending;button.disabled=false;}
 }
 orders.unshift(order);orders=orders.slice(0,20);write('orders',orders);carts[venueId]=[];delete pickupChoices[venueId];write('pickup',pickupChoices);persistCart();
 openDialog(dialogHead(t('testOrder'))+`<div class="dialog-content"><div class="success">${icon('check')}<h2>${t('orderCreated')}</h2><p>${t('orderCreatedBody')}</p><div class="receipt"><strong>${esc(order.id)}</strong><p>${ui('Когда приготовить','When to prepare')}: ${esc(pickupSummary(order.preparation))}</p><div class="receipt-row"><span>${esc(vn(venue()))}</span><strong>${money(order.total)}</strong></div></div><button class="btn" data-action="close">${t('close')}</button></div></div>`);
}
let demoCode='',demoEmail='';
function showProfile(){
 if(profile){openDialog(dialogHead(t('profile'))+`<div class="dialog-content"><p class="note">${t('loginBody')}</p><h3>${esc(profile.email)}</h3><button class="btn text" data-action="logout">${t('logout')}${icon('arrow')}</button><h3 style="margin-top:25px">${t('orders')}</h3>${orders.length?orders.map(o=>`<div class="receipt"><div class="receipt-row"><strong>${esc(o.id)}</strong><span>${money(o.total)}</span></div><small>${esc(vn(venues.find(v=>v.id===o.venue)||venues[0]))} · ${new Date(o.date).toLocaleDateString(lang==='en'?'en-GB':'ru-RU')}</small></div>`).join(''):`<p class="muted small" style="margin-top:15px">${t('noOrders')}</p>`}</div>`);return}
 openDialog(dialogHead(t('loginTitle'))+`<form id="login-form" class="dialog-content"><p class="note">${t('loginBody')}</p><label class="field">${t('email')}<input name="email" type="email" required maxlength="254" placeholder="you@example.com" autocomplete="email"></label><button class="btn full" type="submit">${t('getCode')}${icon('arrow')}</button></form>`);
}
function sendDemoCode(form){demoEmail=String(new FormData(form).get('email'));const a=new Uint32Array(1);crypto.getRandomValues(a);demoCode=String(100000+a[0]%900000);openDialog(dialogHead(t('code'))+`<form id="code-form" class="dialog-content"><p class="note">${t('demoCode')}<strong class="login-code">${demoCode}</strong></p><p class="small muted">${esc(demoEmail)}</p><label class="field">${t('code')}<input name="code" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="one-time-code"></label><button class="btn full" type="submit">${t('login')}${icon('arrow')}</button></form>`)}
function checkCode(form){if(String(new FormData(form).get('code'))!==demoCode){toast(t('wrongCode'));return}profile={email:demoEmail};write('profile',profile);demoCode='';demoEmail='';header();showProfile();toast(t('loggedIn'))}
function showDemo(){openDialog(dialogHead(t('demoTitle'))+`<div class="dialog-content"><p>${t('demoLead')}</p><ol class="status-list">${[1,2,3,4].map(n=>`<li>${t('demoFeature'+n)}</li>`).join('')}</ol><button class="btn full" data-action="close">${t('close')}</button></div>`,'dialog-medium')}
function qr(v=venue()){
 const url=`${location.origin}${location.pathname}#menu?venue=${v.id}`;
 openDialog(dialogHead(t('qr'))+`<div class="dialog-content"><div style="margin:0 0 20px;color:var(--terra)">${icon('qr')}</div><h3>${esc(vn(v))}</h3><p class="small muted" style="margin:15px 0">${t('qrBody')}</p><div class="qr-link-box"><a id="share-url" href="${esc(url)}">${esc(url)}</a></div><button class="btn full" style="margin-top:20px" data-copy="${esc(url)}">${t('copy')}</button></div>`);
}
function sourceSheets(){const sheets=[28,29,30,...venue().kitchen];openDialog(dialogHead(t('menuOriginals'))+`<div class="dialog-content"><p class="note">${t('menuSource')}</p><div class="photo-sheets">${sheets.map(n=>`<button data-sheet="${n}"><img src="/assets/material-${n}.jpg" alt="${t('menuOriginals')} ${n}" loading="lazy"></button>`).join('')}</div></div>`,'dialog-medium')}
function sheet(n){if(!Number.isInteger(n)||n<17||n>30)return;openDialog(dialogHead(t('menuOriginals'))+`<img class="lightbox-image" src="/assets/material-${n}.jpg" alt="${t('menuOriginals')}">`,'lightbox')}
function editor(){return `${pageHead(t('editorTitle'),'',t('editor'))}<section class="wrap" style="padding-bottom:80px"><p class="note">${t('editorNote')}</p><div class="editor-head"><button class="btn secondary" data-action="choose-venue">${icon('pin')}${esc(vn(venue()))}</button><div><button class="btn text" data-action="export-edits">${t('export')} ${icon('arrow')}</button></div></div><div class="editor-scroll"><table class="editor-table"><thead><tr><th>${t('item')}</th><th>${t('price')}</th><th>${t('visible')}</th></tr></thead><tbody>${allFor().map(p=>`<tr><td>${esc(pn(p))}<small>${esc(ct(p.category))}</small></td><td>${p.variants?.length===1?`<input type="number" min="1" max="100000" step="1" data-price-edit="${p.id}" value="${p.price}" aria-label="${t('price')}: ${esc(pn(p))}">`:`<small>${t('variantPrices')} · ${money(p.price)}</small>`}</td><td><input type="checkbox" data-visible-edit="${p.id}" ${p.available?'checked':''} aria-label="${t('visible')}: ${esc(pn(p))}"></td></tr>`).join('')}</tbody></table></div><button class="btn secondary" style="margin-top:30px" data-action="reset-edits">${t('resetChanges')}</button></section>`}
function saveEdit(id,patch){if(!lookup(id))return;edits[venueId]??={};edits[venueId][id]={...edits[venueId][id],...patch};write('edits',edits);header();toast(t('localSaved'))}

document.addEventListener('click',e=>{
 const el=e.target.closest('button,a');if(!el)return;
 if(el.matches('a[href^="#"]')&&!el.closest('#dialog')){$('.mobile-nav')?.classList.remove('open');if(dialog.open)closeDialog();}
 if(el.dataset.favorite!==undefined){restoreFavorite(Number(el.dataset.favorite));return}
 if(el.dataset.addFavorite!==undefined){if(restoreFavorite(Number(el.dataset.addFavorite)))addProduct();return}
 if(el.dataset.removeFavorite!==undefined){favorites.splice(Number(el.dataset.removeFavorite),1);write('favorites',favorites);showFavorites();return}
 if(el.dataset.product){openProduct(el.dataset.product);return}
 if(el.dataset.category){category=el.dataset.category;limit=18;$$('[data-category]').forEach(b=>b.classList.toggle('active',b===el));renderResults();return}
 if(el.dataset.city){cityFilter=el.dataset.city;render(false);return}
 if(el.dataset.selectVenue){selectVenue(el.dataset.selectVenue);return}
 if(el.dataset.qrVenue){qr(venues.find(v=>v.id===el.dataset.qrVenue));return}
 if(el.dataset.axis){changeAxis(el.dataset.axis,el.dataset.axisValue);return}
 if(el.dataset.choiceGroup){selectOption(el.dataset.choiceGroup,el.dataset.choice);return}
 if(el.dataset.variant!==undefined){activeConfig.variant=Number(el.dataset.variant);renderCustomizer(true);return}
 if(el.dataset.qty!==undefined){const i=Number(el.dataset.qty),c=[...cart()];if(!c[i])return;c[i].qty+=Number(el.dataset.delta);carts[venueId]=c.filter(l=>l.qty>0);persistCart();showCart();return}
 if(el.dataset.removeLine!==undefined){carts[venueId]=cart().filter((_,i)=>i!==Number(el.dataset.removeLine));persistCart();showCart();return}
 if(el.dataset.editLine!==undefined){const i=Number(el.dataset.editLine),l=cart()[i];if(l)openProduct(l.id,i);return}
 if(el.dataset.sheet){sheet(Number(el.dataset.sheet));return}
 if(el.dataset.copy){navigator.clipboard.writeText(el.dataset.copy).then(()=>toast(t('copied'))).catch(()=>toast(t('copyFailed')));return}
 const a=el.dataset.action;if(!a)return;
 const actions={favorites:showFavorites,'save-favorite':saveFavorite,'retry-entry':()=>location.reload(),close:closeDialog,'choose-venue':chooseVenue,cart:showCart,profile:showProfile,demo:showDemo,qr:()=>qr(),checkout,'add-product':addProduct,'source-sheets':sourceSheets,
  nav:()=>{const open=$('.mobile-nav').classList.toggle('open');el.setAttribute('aria-expanded',String(open))},
  theme:()=>{theme=theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;write('theme',theme)},
  more:()=>{limit+=18;renderResults()},'reset-search':()=>{category='all';search='';limit=18;render(false)},
  'go-menu':()=>{closeDialog();location.hash=`menu?venue=${venueId}`},logout:()=>{profile=null;write('profile',null);header();showProfile()},
  'export-edits':()=>{const blob=new Blob([JSON.stringify({demo:true,exportedAt:new Date().toISOString(),edits},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='coffee-east-demo-edits.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},
  'reset-edits':()=>{openDialog(dialogHead(t('resetChanges'))+`<div class="dialog-content"><p style="margin-bottom:20px">${t('clearConfirm')}</p><button class="btn full" data-action="confirm-reset">${t('resetChanges')}</button></div>`)},
  'confirm-reset':()=>{edits={};write('edits',edits);closeDialog();render(false);toast(t('localSaved'))}
 };actions[a]?.();
});
document.addEventListener('input',e=>{
 if(e.target.id==='search'){search=e.target.value;limit=18;renderResults()}
 if(e.target.id==='product-note'&&activeConfig){activeConfig.note=e.target.value;updateFavoriteButton();}
});
document.addEventListener('change',e=>{
 if(e.target.name==='pickup-mode'||['pickup-day','pickup-time'].includes(e.target.id)){
   const p={...pickupChoice()};
   if(e.target.name==='pickup-mode')p.mode=e.target.value;
   if(e.target.id==='pickup-day'){p.day=e.target.value;p.time='';}
   if(e.target.id==='pickup-time')p.time=e.target.value;
   pickupChoices[venueId]=p;write('pickup',pickupChoices);
   if(e.target.id!=='pickup-time')$('#pickup-section').outerHTML=scheduleUI();
 }

 if(e.target.id==='language'){lang=e.target.value;write('lang',lang);closeDialog();render(false)}
 if(e.target.dataset.groupSelect&&e.target.value)selectOption(e.target.dataset.groupSelect,e.target.value);
 if(e.target.dataset.visibleEdit)saveEdit(e.target.dataset.visibleEdit,{visible:e.target.checked});
 if(e.target.dataset.priceEdit){const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=100000)saveEdit(e.target.dataset.priceEdit,{price:n});else e.target.value=lookup(e.target.dataset.priceEdit).price;}
});
document.addEventListener('submit',e=>{const id=e.target.id;if(['checkout-form','login-form','code-form'].includes(id)){e.preventDefault();({ 'checkout-form':finishOrder,'login-form':sendDemoCode,'code-form':checkCode})[id](e.target)}});
window.addEventListener('hashchange',()=>{closeDialog();render()});

async function init(){try{
 try{const response=await fetch('/api/health',{cache:'no-store'});if(response.ok)databaseMode=(await response.json()).database==='sqlite';}catch{}
 const results=await Promise.all(['/data/adalet.json','/data/common.json'].map(async url=>{const r=await fetch(url+'?v=11');if(!r.ok)throw new Error('Menu unavailable');return r.json()}));
 [catalog,common]=results;options=catalog.options;
 for(const v of venues){carts[v.id]=(Array.isArray(carts[v.id])?carts[v.id]:[]).filter(l=>l&&lookup(l.id,v.id)?.available).map(l=>{const p=lookup(l.id,v.id);return {...l,venue:v.id,qty:Math.min(20,Math.max(1,Math.trunc(Number(l.qty))||1)),variant:p.variants&&p.variants[l.variant]?l.variant:0,selections:normalize(p,l.selections||{},options),note:String(l.note||'').slice(0,200)}})}
 render();return true;
}catch(err){console.error(err);return false}}
showWelcome();
const contentReady=init();

function favoriteRecipe(){
 if(!activeConfig)return null;const p=lookup(activeConfig.id);
 return {id:p.id,venue:venueId,variant:activeConfig.variant,selections:normalize(p,activeConfig.selections,options),note:activeConfig.note.trim()};
}
function favoriteKey(f){return JSON.stringify([f.venue,f.id,f.variant||0,Object.entries(f.selections||{}).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,[...v].sort()]),(f.note||'').trim()]);}
function isFavorite(){const f=favoriteRecipe();return f&&favorites.some(x=>favoriteKey(x)===favoriteKey(f));}
function updateFavoriteButton(){const b=$('[data-action="save-favorite"]');if(!b)return;const saved=isFavorite();b.setAttribute('aria-pressed',String(saved));b.textContent=(saved?'♥ ':'♡ ')+t(saved?'inFavorites':'saveFavorite');}
function saveFavorite(){
 const f=favoriteRecipe();if(!f)return;
 if(!isFavorite()){
   const next=[...favorites,structuredClone(f)];
   try{localStorage.setItem('ce-favorites',JSON.stringify(next));favorites=next;}catch{toast(t('favoriteFailed'));return;}
 }
 updateFavoriteButton();toast(t('favoriteSaved'));
}
function restoreFavorite(index){
 const f=favorites[index],p=f&&lookup(f.id);if(!p?.available||f.venue!==venueId)return false;
 openProduct(f.id);activeConfig.variant=p.variants?.[f.variant]?f.variant:0;
 activeConfig.selections=normalize(p,f.selections||{},options);activeConfig.note=f.note||'';renderCustomizer();return true;
}
function showFavorites(){
 const rows=favorites.map((f,i)=>({...f,index:i})).filter(f=>f.venue===venueId&&lookup(f.id)?.available);
 openDialog(dialogHead(t('favoritesTitle'))+`<div class="dialog-content"><p class="note">${esc(vn(venue()))}<br>${t('favoritesLocal')}</p>${rows.length?rows.map(f=>{const p=lookup(f.id);return `<article class="favorite-row"><h3>${esc(pn(p))}</h3><p>${esc(lineOptions(f,p))}</p>${f.note?`<p>${esc(f.note)}</p>`:''}<strong class="favorite-price">${money(priceOf(p,normalize(p,f.selections,options),options,f.variant))}</strong><div class="favorite-actions"><button class="btn" data-add-favorite="${f.index}">${t('add')}${icon('plus')}</button><button class="btn secondary" data-favorite="${f.index}">${t('edit')}</button><button class="btn text" data-remove-favorite="${f.index}">${t('remove')}</button></div></article>`}).join(''):`<p>${t('favoriteHint')}</p><button class="btn" data-action="go-menu">${t('openMenu')}</button>`}</div>`);
}
