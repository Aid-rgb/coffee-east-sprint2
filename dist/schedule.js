// Pickup times use the coffee shops' local time, independently of the visitor's timezone.
export function pickupDate(day='today', now=new Date()) {
  const local=new Date(now.getTime()+3*3600000);
  if(day==='tomorrow')local.setUTCDate(local.getUTCDate()+1);
  return local.toISOString().slice(0,10);
}
export function pickupSlots(day='today',now=new Date()) {
  const date=pickupDate(day,now), slots=[];
  for(let minutes=8*60;minutes<=22*60;minutes+=15){
    const time=`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
    if(new Date(`${date}T${time}:00+03:00`)>now)slots.push(time);
  }
  return slots;
}
export function pickupValue(selection,now=new Date()) {
  if(selection.mode==='asap')return {mode:'asap',scheduledAt:null};
  if(!['today','tomorrow'].includes(selection.day)||!pickupSlots(selection.day,now).includes(selection.time))return null;
  return {mode:'scheduled',scheduledAt:`${pickupDate(selection.day,now)}T${selection.time}:00+03:00`};
}
