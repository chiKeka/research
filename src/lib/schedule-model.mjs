// Educational model: fixed, fictional exhibition production only.
export const tasks=[
 {id:'A',name:'Exhibit concept',duration:2,cost:3},
 {id:'B',name:'Illustration design',duration:4,cost:4},
 {id:'C',name:'Text editing',duration:3,cost:2},
 {id:'D',name:'Display assembly',duration:5,cost:5},
 {id:'E',name:'Accessibility review',duration:2,cost:2},
 {id:'F',name:'Gallery opening prep',duration:1,cost:3}
];
export const sequences={serial:{A:[],B:['A'],C:['B'],D:['C'],E:['D'],F:['E']},parallel:{A:[],B:['A'],C:['A'],D:['B','C'],E:['D'],F:['E']}};
export const defaults={sequence:'parallel',overhead:2,values:tasks.map(t=>({duration:t.duration,cost:t.cost})),revisionWeeks:2};
function bounded(n,max){if(!Number.isFinite(n)||n<0||n>max)throw new Error('Use finite nonnegative values within the stated range.');return n}
export function calculateSchedule(input){
 const deps=sequences[input.sequence];if(!deps)throw new Error('Select a fictional sequencing option.');
 if(input.values.length!==tasks.length)throw new Error('Invalid example activities.');
 const overhead=bounded(input.overhead,1000000),revision=bounded(input.revisionWeeks,20);
 const run=extra=>{
  const records=tasks.map((t,i)=>({...t,duration:bounded(input.values[i].duration,100)+ (t.id==='B'?extra:0),cost:bounded(input.values[i].cost,1000000),predecessors:deps[t.id],start:0,end:0,direct:0,lateEnd:0,lateStart:0,slack:0,critical:false}));
  const map=Object.fromEntries(records.map(r=>[r.id,r]));
  for(const r of records){r.start=Math.max(0,...r.predecessors.map(p=>map[p].end));r.end=r.start+r.duration;r.direct=r.duration*r.cost;}
  const finish=Math.max(...records.map(r=>r.end));
  for(const r of [...records].reverse()){const next=records.filter(x=>x.predecessors.includes(r.id));r.lateEnd=next.length?Math.min(...next.map(x=>x.lateStart)):finish;r.lateStart=r.lateEnd-r.duration;r.slack=Math.max(0,r.lateStart-r.start);r.critical=r.slack<1e-8;}
  const direct=records.reduce((sum,r)=>sum+r.direct,0),programme=overhead*finish;
  return {records,finish,direct,programme,total:direct+programme};
 };
 const baseline=run(0),scenario=run(revision);
 return {baseline,scenario,extraTime:scenario.finish-baseline.finish,extraDirect:scenario.direct-baseline.direct,extraOverhead:scenario.programme-baseline.programme,extraCost:scenario.total-baseline.total};
}
