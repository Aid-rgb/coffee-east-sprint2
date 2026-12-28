// The source's absolute variant prices replace the base price; free groups add zero.
export function groupsOf(item) { return item.packedCustomizerSchema?.groups || []; }
export function visible(group, selections) {
  const rule=group.visibleWhen;
  return !rule || (rule.optIn || []).some(id => (selections[rule.groupSlug] || []).includes(id));
}
export function normalize(item, selections, options) {
  const result={};
  for(const g of groupsOf(item)) {
    if(!visible(g,{...selections,...result})) continue;
    const refs=g.optionRefs.filter(id=>options[id] && !(g.disabledPoolOptionIds||[]).includes(id));
    let chosen=(selections[g.slug]||[]).filter(id=>refs.includes(id));
    const min=g.minSelections ?? (g.required?1:0), max=g.maxSelections || 1;
    if(!chosen.length && g.defaultOptionId && refs.includes(g.defaultOptionId)) chosen=[g.defaultOptionId];
    if(chosen.length<min) chosen=[...chosen,...refs.filter(id=>!chosen.includes(id))].slice(0,min);
    result[g.slug]=chosen.slice(0,max);
  }
  return result;
}
export function priceOf(item,selections,options,variantIndex=0) {
  const base=item.variants?(item.variants[variantIndex]?.price ?? item.price):Number(item.price);
  let absolute=null, delta=0;
  for(const g of groupsOf(item)) {
    if(!visible(g,selections)) continue;
    for(const id of selections[g.slug]||[]) {
      if(!g.optionRefs.includes(id) || !options[id]) continue;
      const price=Number(options[id].priceDelta)||0;
      if(g.pricingMode==='absolute') absolute=price;
      else if(g.pricingMode==='delta') delta+=price;
    }
  }
  return (absolute ?? base)+delta;
}
export function cartTotal(cart,lookup,options) {
  return cart.reduce((sum,line)=>{
    const p=lookup(line.id,line.venue);
    return p ? sum + priceOf(p,normalize(p,line.selections||{},options),options,line.variant||0)*Math.min(20,Math.max(1,Math.trunc(line.qty)||1)) : sum;
  },0);
}
export function safeText(v) {return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
