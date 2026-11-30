// Independent illustrative service capacity and budget allocation. No actual facility or region data.
export const DEFAULT_NEEDS={
 horizon:10,budget:55,currency:'CU',weights:{severity:50,benefit:30,feasibility:20},
 services:[
 {name:'Community learning',population:100000,growth:1.5,rate:50,capacity:4400,loss:.5,maxUnits:1800,unitCost:.04,benefit:80,feasibility:65},
 {name:'Recreation spaces',population:100000,growth:1.5,rate:20,capacity:1800,loss:1,maxUnits:650,unitCost:.035,benefit:65,feasibility:85},
 {name:'Public service access',population:75000,growth:2,rate:10,capacity:620,loss:.7,maxUnits:400,unitCost:.15,benefit:90,feasibility:55}
 ]};
const number=(v,min,max,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v));
export function validateNeeds(x){
 if(!number(x.horizon,1,30,true)||!number(x.budget,0,1e9)||typeof x.currency!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 _]{0,11}$/.test(x.currency))throw RangeError('Check horizon, budget and currency label.');
 const weights=['severity','benefit','feasibility'];if(weights.some(k=>!number(x.weights?.[k],0,100))||weights.reduce((s,k)=>s+x.weights[k],0)<=0)throw RangeError('Use nonnegative weights with a positive total.');
 if(!Array.isArray(x.services)||x.services.length<1||x.services.length>8)throw RangeError('Use 1–8 service categories.');
 for(const s of x.services)if(typeof s.name!=='string'||!s.name.trim()||s.name.length>60||!number(s.population,0,1e9)||!number(s.growth,-10,20)||!number(s.rate,0,1e5)||!number(s.capacity,0,1e9)||!number(s.loss,0,100)||!number(s.maxUnits,0,1e9)||!number(s.unitCost,.000001,1e6)||!number(s.benefit,0,100)||!number(s.feasibility,0,100))throw RangeError('Check service assumptions: '+s.name);
}
export function capitalNeeds(x){
 validateNeeds(x);const totalWeight=x.weights.severity+x.weights.benefit+x.weights.feasibility,weights=Object.fromEntries(Object.entries(x.weights).map(([k,v])=>[k,v/totalWeight]));
 const rows=x.services.map((s,i)=>{
  const population=s.population*Math.pow(1+s.growth/100,x.horizon),demand=population*s.rate/1000,retained=s.capacity*Math.pow(1-s.loss/100,x.horizon),gap=Math.max(0,demand-retained);
  const severity=demand>0?100*gap/demand:0,candidate=Math.min(gap,s.maxUnits),score=weights.severity*severity+weights.benefit*s.benefit+weights.feasibility*s.feasibility;
  return {index:i,population,demand,retained,gap,severity,benefit:s.benefit,feasibility:s.feasibility,score,candidate,candidateCost:candidate*s.unitCost,allocated:0,spend:0,unmet:gap};
 });
 const order=rows.filter(r=>r.candidate>0).sort((a,b)=>b.score-a.score||a.index-b.index);
 let remaining=x.budget;
 for(const r of order){const s=x.services[r.index],units=Math.min(r.candidate,remaining/s.unitCost);r.allocated=units;r.spend=units*s.unitCost;r.unmet=Math.max(0,r.gap-units);remaining=Math.max(0,remaining-r.spend)}
 return {rows,order:order.map(r=>r.index),weights,budget:x.budget,spent:rows.reduce((s,r)=>s+r.spend,0),remaining,candidateCost:rows.reduce((s,r)=>s+r.candidateCost,0)};
}
