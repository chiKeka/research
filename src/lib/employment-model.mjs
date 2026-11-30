// Independent conditional gross employment arithmetic; no published coefficients embedded.
export const DEFAULT_EMPLOYMENT={
 spend:100,years:4,baseYear:2026,currency:'CU',region:'Illustrative region',includeInduced:false,localScale:100,coefficientScale:100,
 categories:[
 {name:'Construction services',share:45,eligible:75,direct:7,indirect:3,induced:2,source:'Synthetic example'},
 {name:'Materials & equipment',share:35,eligible:40,direct:3,indirect:2,induced:1,source:'Synthetic example'},
 {name:'Professional services',share:20,eligible:85,direct:9,indirect:2,induced:1.5,source:'Synthetic example'}
 ]};
const number=(v,min,max,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v));
const str=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function validateEmployment(x){
 if(!number(x.spend,0,1000000)||!number(x.years,.25,50)||!number(x.baseYear,1900,2200,true)||!str(x.region,100)||typeof x.currency!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 _]{0,11}$/.test(x.currency))throw RangeError('Check investment, years, region, currency and base year.');
 if(typeof x.includeInduced!=='boolean'||!number(x.localScale,0,200)||!number(x.coefficientScale,0,200))throw RangeError('Check scenario controls.');
 if(!Array.isArray(x.categories)||x.categories.length<1||x.categories.length>8)throw RangeError('Use 1–8 spending categories.');
 for(const c of x.categories)if(!str(c.name,60)||!str(c.source,240)||!number(c.share,0,100)||!number(c.eligible,0,100)||['direct','indirect','induced'].some(k=>!number(c[k],0,100000)))throw RangeError('Check category assumptions: '+c.name);
 const sum=x.categories.reduce((s,c)=>s+c.share,0);if(Math.abs(sum-100)>1e-8)throw RangeError('Spending allocation must sum to 100%; currently '+sum.toFixed(2)+'%.');
}
export function employment(x){
 validateEmployment(x);
 const cats=x.categories.map(c=>{
  const assigned=x.spend*c.share/100,eligiblePct=Math.min(100,c.eligible*x.localScale/100),eligible=assigned*eligiblePct/100,excluded=assigned-eligible,scale=x.coefficientScale/100;
  const direct=eligible*c.direct*scale,indirect=eligible*c.indirect*scale,induced=x.includeInduced?eligible*c.induced*scale:0,total=direct+indirect+induced;
  return {assigned,eligiblePct,eligible,excluded,direct,indirect,induced,total,averageFTE:total/x.years};
 });
 const totals=Object.fromEntries(['assigned','eligible','excluded','direct','indirect','induced','total'].map(k=>[k,cats.reduce((s,c)=>s+c[k],0)]));
 return {categories:cats,...totals,averageFTE:totals.total/x.years,baseYear:x.baseYear,currency:x.currency,region:x.region,years:x.years};
}
export function impactSensitivity(x){
 const current=employment(x).total;
 return [
  {name:'Eligible local share',low:employment({...x,localScale:Math.max(0,x.localScale*.8)}).total,high:employment({...x,localScale:Math.min(200,x.localScale*1.2)}).total,range:'±20% of current scale, capped by limits'},
  {name:'Employment coefficients',low:employment({...x,coefficientScale:Math.max(0,x.coefficientScale*.8)}).total,high:employment({...x,coefficientScale:Math.min(200,x.coefficientScale*1.2)}).total,range:'±20% of current scale, capped by limits'},
  {name:'Household induced channel',low:employment({...x,includeInduced:false}).total,high:employment({...x,includeInduced:true}).total,range:'Without / with separately estimated induced effects'}
 ].map(s=>({...s,baseline:current}));
}
