import {tools,levels,fixtures,evidenceDate} from '../data/lab-validation.mjs';
import {discountValue,economicFromPresentValues,comparePresentCosts} from './evidence-arithmetic.mjs';
import {calculateSchedule} from './schedule-model.mjs';
import {capitalNeeds} from './capital-needs-model.mjs';
import {workforce} from './workforce-model.mjs';
import {employment} from './employment-model.mjs';
const sum=values=>values.reduce((a,b)=>a+b,0);
const pv=(values,rate,start=0,base=0)=>sum(values.map((v,i)=>discountValue(v,rate,start+i-base)));
const bisectIRR=(flows)=>{
 let lo=0,hi=1;
 if(pv(flows,lo)*pv(flows,hi)>0)throw Error('IRR is not bracketed in this fixture');
 for(let i=0;i<90;i++){const mid=(lo+hi)/2;if(pv(flows,lo)*pv(flows,mid)<=0)hi=mid;else lo=mid}
 return 100*(lo+hi)/2;
};
export function evaluate(f){
 const i=f.inputs;
 switch(f.type){
 case 'capacity': {
 const groups=i.groups, r=capitalNeeds({horizon:1,budget:0,currency:'CU',weights:{severity:100,benefit:0,feasibility:0},services:groups.map(g=>({name:g.name,population:g.demand,growth:0,rate:1000,capacity:g.capacity,loss:0,maxUnits:0,unitCost:1,benefit:0,feasibility:0}))});
 const net=r.rows.map(x=>x.retained-x.demand); return {...Object.fromEntries(net.map((n,j)=>['netSpare'+j,n])),netSpare:sum(net),totalGap:sum(r.rows.map(r=>r.gap)),...Object.fromEntries(r.rows.map((r,j)=>['gap'+j,r.gap]))};
 }
 case 'workforce':{
 const roles=i.roles.map(r=>({name:r.name,capacity:r.supply,availability:100,changeMonth:13,newCapacity:r.supply}));
 const r=workforce({horizon:12,roles,projects:[{name:'Annual equivalent workload',start:1,duration:12,shape:'uniform',work:i.roles.map(r=>r.requirement*12)}]});
 return {...Object.fromEntries(r.roles.map((r,j)=>['gap'+j,r.shortfall/12])),...Object.fromEntries(r.roles.map((r,j)=>['ratio'+j,r.supply/r.demand])),grossGap:r.totalShortfall/12,netGap:sum(r.roles.map(r=>(r.demand-r.supply)/12))};
 }
 case 'employment':{const r=employment(i);return {...r,typeI:r.direct+r.indirect,typeIMultiplier:(r.direct+r.indirect)/r.direct,typeIIMultiplier:r.total/r.direct};}
 case 'completion-pairs':{
 const pairs=i.pairs,n=pairs.length,ratios=pairs.map(([,p,a])=>a/p).sort((a,b)=>a-b);
 return {n,medianRatio:n%2?ratios[(n-1)/2]:(ratios[n/2-1]+ratios[n/2])/2,baselineMAE:sum(pairs.map(([,p,a])=>Math.abs(a-p)))/n,meanSigned:sum(pairs.map(([,p,a])=>a-p))/n,longer:pairs.filter(([,p,a])=>a>p).length};
 }
 case 'economic-pv':return Object.fromEntries(i.comparisons.flatMap((r,j)=>Object.entries(economicFromPresentValues(r.benefit,r.cost)).map(([k,v])=>[k+j,v])));
 case 'economic-flow': {const result=economicFromPresentValues(pv(i.benefits,i.rate,i.startYear,i.baseYear),pv(i.costs,i.rate,i.startYear,i.baseYear));return {...result,irr:bisectIRR(i.benefits.map((b,j)=>b-i.costs[j]))};}
 case 'present-cost':return comparePresentCosts(sum(i.conventional.map(c=>c.value)),sum(i.alternative.map(c=>c.value)));
 case 'dcf-cost':return comparePresentCosts(pv(i.conventional,i.rate),pv(i.alternative,i.rate));
 case 'schedule':{const r=calculateSchedule(i);return {baselineFinish:r.baseline.finish,revisedFinish:r.scenario.finish,baselineTotal:r.baseline.total,extraCost:r.extraCost};}
 case 'employment-ratio':return {staffAverage:i.staffJobYears/i.years,estimatedTotal:i.estimatedDirect*i.typeII,estimatedCombined:i.estimatedDirect*(i.typeII-1)};
 default: throw Error('Unsupported evidence fixture: '+f.id);
 }
}
export function evaluateFixture(f){
 const observed=evaluate(f);
 return {...f,checks:f.expected.map(e=>({...e,calculated:observed[e.key],pass:Number.isFinite(observed[e.key])&&Math.abs(observed[e.key]-e.value)<=e.tolerance+1e-10}))};
}
export function validationReport(){
 const cases=fixtures.map(evaluateFixture);
 const toolStatus=tools.map(t=>{const cs=cases.filter(c=>c.tool===t.id);const passed=cs.filter(c=>c.checks.every(c=>c.pass));const strongest=['predictive','retrospective','arithmetic'].find(level=>passed.some(c=>c.level===level))||'pending';return {...t,strongest,caseIds:cs.map(c=>c.id),passed:passed.length,total:cs.length};});
 return {schemaVersion:1,evidenceDate,levels,tools:toolStatus,cases,totalCases:cases.length,passedCases:cases.filter(c=>c.checks.every(c=>c.pass)).length,checkCount:cases.reduce((s,c)=>s+c.checks.length,0),checksPassed:cases.reduce((s,c)=>s+c.checks.filter(k=>k.pass).length,0)};
}
