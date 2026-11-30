// Independent synthetic FTE-month workload accounting. No jurisdictional productivity coefficients.
export const SHAPES={uniform:'Uniform',front:'Front-loaded',peak:'Middle-loaded',back:'Back-loaded'};
export const DEFAULT_WORKFORCE={
 horizon:18,
 roles:[
  {name:'Design',capacity:5,availability:85,changeMonth:10,newCapacity:6},
  {name:'Delivery',capacity:8,availability:85,changeMonth:10,newCapacity:9},
  {name:'Controls',capacity:4,availability:90,changeMonth:13,newCapacity:4},
  {name:'Operations readiness',capacity:3,availability:80,changeMonth:13,newCapacity:4}
 ],
 projects:[
  {name:'Project A',start:1,duration:10,shape:'peak',work:[22,42,16,8]},
  {name:'Project B',start:5,duration:9,shape:'uniform',work:[18,30,18,12]},
  {name:'Project C',start:9,duration:8,shape:'back',work:[16,38,12,15]}
 ]
};
const num=(v,min,max,int=false)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v));
const name=v=>typeof v==='string'&&v.trim().length>0&&v.length<=60;
export function validateWorkforce(x){
 if(!num(x.horizon,6,36,true))throw RangeError('Planning horizon must be 6–36 months.');
 if(!Array.isArray(x.roles)||x.roles.length<1||x.roles.length>6)throw RangeError('Use 1–6 roles.');
 if(!Array.isArray(x.projects)||x.projects.length<1||x.projects.length>8)throw RangeError('Use 1–8 projects.');
 for(const r of x.roles)if(!name(r.name)||!num(r.capacity,0,10000)||!num(r.newCapacity,0,10000)||!num(r.availability,0,100)||!num(r.changeMonth,1,37,true))throw RangeError('Invalid role assumptions: '+r.name);
 for(const p of x.projects)if(!name(p.name)||!num(p.start,1,36,true)||!num(p.duration,1,36,true)||!Object.hasOwn(SHAPES,p.shape)||!Array.isArray(p.work)||p.work.length!==x.roles.length||p.work.some(v=>!num(v,0,360000)))throw RangeError('Invalid project assumptions: '+p.name);
}
export function workloadWeights(duration,shape){
 if(!num(duration,1,36,true)||!Object.hasOwn(SHAPES,shape))throw RangeError('Invalid workload distribution.');
 const vals=Array.from({length:duration},(_,i)=>shape==='front'?duration-i:shape==='back'?i+1:shape==='peak'?Math.min(i+1,duration-i):1),total=vals.reduce((s,v)=>s+v,0);
 return vals.map(v=>v/total);
}
export function workforce(x){
 validateWorkforce(x);
 const weights=x.projects.map(p=>workloadWeights(p.duration,p.shape));
 const months=Array.from({length:x.horizon},(_,i)=>{
  const month=i+1;
  const roles=x.roles.map((r,j)=>{
   const contributions=x.projects.map((p,k)=>month>=p.start&&month<p.start+p.duration?p.work[j]*weights[k][month-p.start]:0);
   const demand=contributions.reduce((s,v)=>s+v,0),supply=(month>=r.changeMonth?r.newCapacity:r.capacity)*r.availability/100;
   return {demand,supply,shortfall:Math.max(0,demand-supply),spare:Math.max(0,supply-demand),utilization:supply===0?null:demand/supply,contributions};
  });
  return {month,roles,demand:roles.reduce((s,r)=>s+r.demand,0),supply:roles.reduce((s,r)=>s+r.supply,0),shortfall:roles.reduce((s,r)=>s+r.shortfall,0)};
 });
 const totals=x.roles.map((_,r)=>({demand:months.reduce((s,m)=>s+m.roles[r].demand,0),supply:months.reduce((s,m)=>s+m.roles[r].supply,0),shortfall:months.reduce((s,m)=>s+m.roles[r].shortfall,0),peak:Math.max(...months.map(m=>m.roles[r].shortfall))}));
 const projectDemand=x.projects.map((p,k)=>p.work.map((w,r)=>({scheduled:w,inside:months.reduce((s,m)=>s+m.roles[r].contributions[k],0),outside:Math.max(0,w-months.reduce((s,m)=>s+m.roles[r].contributions[k],0))})));
 return {months,roles:totals,projectDemand,totalShortfall:months.reduce((s,m)=>s+m.shortfall,0),peak:months.reduce((a,b)=>b.shortfall>a.shortfall?b:a,months[0])};
}
