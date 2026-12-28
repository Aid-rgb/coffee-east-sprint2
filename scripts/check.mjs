import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {groupsOf,normalize,visible,priceOf,cartTotal,safeText} from '../dist/core.js';
const data=JSON.parse(readFileSync(new URL('../dist/data/adalet.json',import.meta.url)));
const common=JSON.parse(readFileSync(new URL('../dist/data/common.json',import.meta.url)));
const options=data.options;
const cap=data.items.find(p=>p.name==='Капучино');
const variant=groupsOf(cap).find(g=>g.slug==='variant');
const selected=(size,milk,grain)=>variant.optionRefs.find(id=>{const c=options[id].choices;return c.size===size&&c.milk===milk&&c.grain===grain});
let s=normalize(cap,{},options);
assert.equal(priceOf(cap,s,options),180,'Default cappuccino price');
s=normalize(cap,{...s,variant:[selected('350 мл','dairy','regular')]},options);
assert.equal(priceOf(cap,s,options),230,'350ml replaces base, does not add base');
s=normalize(cap,{...s,variant:[selected('350 мл','alternative','regular')]},options);
assert.equal(priceOf(cap,s,options),305,'Alternative milk free selection must not double charge');
assert(s.milk?.length===1,'Conditional required milk group initialized');
const shot=groupsOf(cap).find(g=>g.slug==='extra-shot');
s=normalize(cap,{...s,'extra-shot':[shot.optionRefs.find(id=>options[id].priceDelta===55)]},options);
assert.equal(priceOf(cap,s,options),360,'Extra shot adds precisely 55');
s=normalize(cap,{...s,variant:[selected('350 мл','dairy','regular')]},options);
assert(!s.milk,'Hidden milk removed');
assert.equal(priceOf(cap,s,options),285,'Hidden options do not affect price');
const topping=groupsOf(cap).find(g=>g.slug==='topping');
s=normalize(cap,{...s,topping:topping.optionRefs.slice(0,7)},options);
assert.equal(s.topping.length,3,'Maximum three toppings');
assert.deepEqual(normalize(cap,{variant:['forged-id']},options).variant,[variant.defaultOptionId],'Reject forged variant');
const adalet=()=>cap;
assert.equal(cartTotal([{id:cap.id,venue:'adalet',qty:2,selections:normalize(cap,{},options)}],adalet,options),360);
assert.equal(cartTotal([{id:'missing',qty:1}],()=>null,options),0);
assert.equal(safeText('<img onerror="x">'),'&lt;img onerror=&quot;x&quot;&gt;');
for(const p of data.items){
 const sel=normalize(p,{},options);const value=priceOf(p,sel,options);
 assert(Number.isFinite(value)&&value>1,`Valid default price: ${p.name}`);
 for(const g of groupsOf(p).filter(g=>visible(g,sel))){assert((sel[g.slug]?.length||0)>=(g.minSelections||0),`Required selection: ${p.name}/${g.slug}`)}
}
for(const v of ['gorkogo','october','bakhchisaray']){
 const p=common.kitchens[v].find(p=>p.name==='Мини-кюнефе с мороженым');
 assert.equal(priceOf(p,{},options),v==='october'?240:260,`Branch-specific kunefe price: ${v}`);
}
for(const p of [...data.items,...common.items,...Object.values(common.kitchens).flat()]){
 if(p.image)assert(existsSync(new URL('../dist'+p.image,import.meta.url)),`Missing image ${p.image}`);
 assert(p.price>1,`No placeholder price ${p.name}`);
}
for(const o of Object.values(options))if(o.iconUrl)assert(existsSync(new URL('../dist'+o.iconUrl,import.meta.url)),`Missing option image ${o.iconUrl}`);
console.log('Passed: default prices for 58 archived drinks, absolute/free/delta pricing, conditional options, selection limits, cart totals, branch price differences, escaping and all image paths.');
for(const p of common.items.filter(p=>groupsOf(p).length)){
 for(let i=0;i<p.variants.length;i++){
  const selections=normalize(p,{},options);
  assert.equal(priceOf(p,selections,options,i),p.variants[i].price,`Common branch base preserved: ${p.name}/${i}`);
  const plastic=normalize(p,{...selections,serving:['plastic-cup-10']},options);
  assert.equal(priceOf(p,plastic,options,i),p.variants[i].price+10,`Plastic cup surcharge: ${p.name}/${i}`);
 }
}
const {pickupSlots,pickupValue,pickupDate}=await import('../dist/schedule.js');
const late=new Date('2026-11-05T21:59:00+03:00');
assert.deepEqual(pickupSlots('today',late),['22:00']);
assert.deepEqual(pickupSlots('today',new Date('2026-11-05T22:00:00+03:00')),[]);
assert.equal(pickupSlots('tomorrow',late)[0],'08:00');
assert.equal(pickupSlots('tomorrow',late).at(-1),'22:00');
assert.equal(pickupValue({mode:'scheduled',day:'today',time:'08:00'},late),null);
assert.equal(pickupValue({mode:'scheduled',day:'tomorrow',time:'09:15'},late).scheduledAt,'2026-11-06T09:15:00+03:00');
assert.equal(pickupDate('tomorrow',new Date('2026-12-31T23:59:00+03:00')),'2027-01-01');
assert.equal(pickupValue({mode:'asap'},late).scheduledAt,null);
console.log('Passed: common menu variant prices and plastic cup +10; pickup boundaries, timezone, tomorrow and year rollover.');
