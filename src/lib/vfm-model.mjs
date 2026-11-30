import {discountValue,comparePresentCosts} from './evidence-arithmetic.mjs';
// Independent educational public-fiscal comparison. All money inputs are base-year millions.
// Cash flows use year-end nominal units; one common nominal discount rate.
// Contract families describe responsibilities, not nationally standardized rates or outcomes.
// The cash-flow engine distinguishes direct public funding from availability-funded private capital.
export const METHOD_PROFILES={
 dbb:{name:'Design–Bid–Build (DBB)',family:'Separate design and construction',note:'The owner procures design and construction separately. Calibrate actual construction contract pricing, risk allocation and retained interface risk.'},
 db:{name:'Design–Build (DB)',family:'Integrated design and construction',note:'A design-builder undertakes design and construction. Price, accountability and transfer depend on the signed contract.'},
 cm:{name:'Construction Management (agency/adviser)',family:'Owner contracts construction',note:'The manager advises the owner; construction contracts remain separate. Include manager fees in base or oversight costs once.'},
 cmr:{name:'Construction Management at risk / as constructor',family:'Manager as constructor',note:'The manager takes construction responsibility, potentially under a cost-plus or guaranteed-maximum-price mechanism. Actual caps and exceptions matter.'},
 epc:{name:'EPC / turnkey',family:'Engineering, procurement and construction',note:'This profile models a publicly funded integrated contract. Turnkey scope, guarantees, fixed-price terms and financing must be checked; the name alone does not allocate risk.'},
 pdb:{name:'Progressive Design–Build',family:'Early collaboration / later price agreement',note:'Design-builder engaged before the final scope and price are settled. Model actual agreement and expected public exposure rather than assuming any savings.'},
 ipd:{name:'Integrated Project Delivery (IPD)',family:'Multiparty collaborative delivery',note:'Parties can share incentives, risk and reward under a multiparty agreement. The model uses expected public cost and risk shares; it does not reproduce a specific gain/pain pool.'},
 alliance:{name:'Alliance / target-cost',family:'Collaborative or target-cost arrangements',note:'Collaborative delivery and target-cost payment structures vary. Use evidence-based expected public cost and risk shares; shared management does not imply risk transfer.'},
 custom:{name:'Custom public-funded profile',family:'User-calibrated comparator',note:'Use for locally defined direct public-funded arrangements not captured by the named families. Record your contract assumptions and scope.'},
 p3:{name:'P3 / PPP (government-pays)',family:'Availability-funded private capital',note:'Capital is privately financed and recovered through modelled government-funded fixed recovery; include equivalent lifecycle public costs. No user-pays or demand-risk revenues.'}
};
export const METHOD_NAMES=Object.fromEntries(Object.entries(METHOD_PROFILES).map(([id,p])=>[id,p.name]));
export const PPP_SCOPE={dbfm:'Availability-based DBFM',dbfom:'Availability-based DBFOM'};
export const COMPONENTS=['capital','serviceCapital','operations','renewals','oversight','retained','transferred'];
const neutral={capital:100,operations:100,renewals:100,procurement:1,monitoring:.4,constructionRetention:90,operationRetention:100,riskPrice:100};
export const DEFAULT={
 baseYear:2026,currency:'CU',pppScope:'dbfm',
 capex:120,buildYears:3,operateYears:25,operations:2.2,renewal:8,renewalEvery:10,inflation:2,discount:5,
 debtShare:70,debtRate:6,equityRate:10,constructionProb:25,constructionImpact:30,operationProb:15,operationImpact:0.8,
 methods:Object.fromEntries(Object.keys(METHOD_PROFILES).map(id=>[id,id==='p3'?{capital:100,operations:100,renewals:100,procurement:2,monitoring:.6,constructionRetention:30,operationRetention:40,riskPrice:110}:{...neutral}]))
};
export const GLOBAL_FIELDS={
 baseYear:[1900,2200,true],capex:[0,1000000],buildYears:[1,10,true],operateYears:[1,50,true],operations:[0,1000000],renewal:[0,1000000],renewalEvery:[1,50,true],
 inflation:[-5,15],discount:[0,25],debtShare:[0,100],debtRate:[0,30],equityRate:[0,30],
 constructionProb:[0,100],constructionImpact:[0,1000000],operationProb:[0,100],operationImpact:[0,1000000]
};
export const METHOD_FIELDS={capital:[0,300],operations:[0,300],renewals:[0,300],procurement:[0,1000000],monitoring:[0,1000000],constructionRetention:[0,100],operationRetention:[0,100],riskPrice:[0,300]};
const clone=x=>JSON.parse(JSON.stringify(x));
export function validate(input){
 if(typeof input.currency!=='string'||! /^[A-Za-z0-9][A-Za-z0-9 _]{0,11}$/.test(input.currency))throw new RangeError('Invalid currency unit');
 if(!Object.hasOwn(PPP_SCOPE,input.pppScope))throw new RangeError('Invalid government-pays PPP scope');
 const check=(v,[min,max,integer])=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v));
 for(const [k,r] of Object.entries(GLOBAL_FIELDS))if(!check(input[k],r))throw new RangeError('Invalid '+k);
 for(const m of Object.keys(METHOD_NAMES))for(const [k,r] of Object.entries(METHOD_FIELDS))if(!check(input.methods?.[m]?.[k],r))throw new RangeError('Invalid '+m+' '+k);
}
export function annuity(principal,rate,n){
 if(!Number.isFinite(principal)||!Number.isFinite(rate)||!Number.isInteger(n)||n<1||rate<0)throw new RangeError('Invalid annuity');
 return rate===0?principal/n:principal*rate/(-Math.expm1(-n*Math.log1p(rate)));
}
const zero=(year)=>({year,...Object.fromEntries(COMPONENTS.map(k=>[k,0]))});
const sum=row=>COMPONENTS.reduce((s,k)=>s+row[k],0);
// Private finance is tranches raised proportionally for each construction draw at year end.
export function calculate(input){
 validate(input);
 const B=input.buildYears,T=input.operateYears,H=B+T, inf=input.inflation/100, disc=input.discount/100, ds=input.debtShare/100, dr=input.debtRate/100, er=input.equityRate/100;
 const escalate=(x,t)=>x*Math.pow(1+inf,t);
 const discount=(x,t)=>discountValue(x,disc,t);
 const riskBuild=input.constructionProb/100*input.constructionImpact;
 const riskOperate=input.operationProb/100*input.operationImpact;
 const finance=draws=>{
  let debt=0,equity=0;
  for(const {year,amount} of draws){debt+=amount*ds*Math.pow(1+dr,B-year);equity+=amount*(1-ds)*Math.pow(1+er,B-year)}
  return {principal:debt+equity,debt,equity,payment:annuity(debt,dr,T)+annuity(equity,er,T)};
 };
 const methods={};
 for(const id of Object.keys(METHOD_NAMES)){
  const m=input.methods[id];
  const isP3=id==='p3', rows=Array.from({length:H},(_,i)=>zero(i+1));
  const cp=m.constructionRetention/100,op=m.operationRetention/100,price=m.riskPrice/100;
  const capDraws=Array.from({length:B},(_,i)=>({year:i+1,amount:escalate(input.capex*m.capital/100/B,i+1)}));
  const buildRisk=escalate(riskBuild,B);
  const financeBase=isP3?finance(capDraws):null;
  const financeRisk=isP3?finance([{year:B,amount:buildRisk*(1-cp)*price}]):null;
  for(const row of rows){
   const t=row.year;
   if(t===1)row.oversight+=escalate(m.procurement,t);
   if(t<=B){
    if(!isP3)row.capital=capDraws[t-1].amount;
    if(t===B){row.retained+=buildRisk*cp;if(!isP3)row.transferred+=buildRisk*(1-cp)*price;}
   } else {
    const age=t-B;
    if(isP3){row.serviceCapital=financeBase.payment;row.transferred+=financeRisk.payment;}
    row.operations=escalate(input.operations*m.operations/100,t);
    if(age%input.renewalEvery===0)row.renewals=escalate(input.renewal*m.renewals/100,t);
    row.oversight+=escalate(m.monitoring,t);
    const r=escalate(riskOperate,t);row.retained+=r*op;row.transferred+=r*(1-op)*price;
   }
   row.total=sum(row);row.pv=discount(row.total,t);
  }
  const npvBy=Object.fromEntries(COMPONENTS.map(k=>[k,rows.reduce((s,r)=>s+discount(r[k],r.year),0)]));
  const npv=Object.values(npvBy).reduce((a,b)=>a+b,0);
  const nominalTotal=rows.reduce((a,r)=>a+r.total,0);
  methods[id]={npv,npvBy,rows,nominalTotal,financing:isP3?{base:financeBase,transferredConstructionRisk:financeRisk}:null};
 }
 return {methods,years:H,constructionYears:B,operatingYears:T,baseYear:input.baseYear,currency:input.currency,pppScope:input.pppScope};
}
export const gap=(result,comparator)=>comparePresentCosts(result.methods[comparator].npv,result.methods.p3.npv).gap;
export function sensitivity(input,comparator){
 /** @type {Array<[string,string,(a:any)=>void,(a:any)=>void]>} */
 const specs=[
 ['Public discount rate','±1 percentage point',a=>a.discount=Math.max(0,a.discount-1),a=>a.discount=Math.min(25,a.discount+1)],
 ['P3 capital factor','±10% of assumption',a=>a.methods.p3.capital*=.9,a=>a.methods.p3.capital=Math.min(300,a.methods.p3.capital*1.1)],
 ['Private debt rate','±1 percentage point',a=>a.debtRate=Math.max(0,a.debtRate-1),a=>a.debtRate=Math.min(30,a.debtRate+1)],
 ['Private equity rate','±1 percentage point',a=>a.equityRate=Math.max(0,a.equityRate-1),a=>a.equityRate=Math.min(30,a.equityRate+1)],
 ['P3 transferred-risk price','±20% of assumption',a=>a.methods.p3.riskPrice*=.8,a=>a.methods.p3.riskPrice=Math.min(300,a.methods.p3.riskPrice*1.2)],
 ['Construction risk impact','±20% of assumption',a=>a.constructionImpact*=.8,a=>a.constructionImpact=Math.min(1000000,a.constructionImpact*1.2)]
 ];
 return specs.map(([label,change,lo,hi])=>{const low=clone(input),high=clone(input);lo(low);hi(high);return {label,change,low:gap(calculate(low),comparator),high:gap(calculate(high),comparator)}}).sort((a,b)=>Math.abs(b.high-b.low)-Math.abs(a.high-a.low));
}
/** @returns {{kind:'flat'}|{kind:'negative'|'crossing',value:number}} */
export function breakeven(input,comparator){
 // Linear in the private capital factor holding all other assumptions fixed.
 const base=clone(input),unit=clone(input);base.methods.p3.capital=0;unit.methods.p3.capital=100;
 const g0=gap(calculate(base),comparator),g100=gap(calculate(unit),comparator),slope=(g0-g100)/100;
 if(Math.abs(slope)<1e-10)return {kind:'flat'};
 const value=g0/slope;return value<0?{kind:'negative',value}:{kind:'crossing',value};
}
