import {tasks,defaults,calculateSchedule} from './schedule-model.mjs';
const $=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>$(id) as HTMLInputElement;
const durations=Array.from(document.querySelectorAll<HTMLInputElement>('.duration')),costs=Array.from(document.querySelectorAll<HTMLInputElement>('.cost'));
const format=(n:number)=>n.toLocaleString('en',{maximumFractionDigits:2});
const settings=()=>({sequence:(input('sequence').value as 'parallel'|'serial'),revisionWeeks:input('revision').valueAsNumber,overhead:input('overhead').valueAsNumber,values:durations.map((d,i)=>({duration:d.valueAsNumber,cost:costs[i].valueAsNumber}))});
let result:ReturnType<typeof calculateSchedule>|undefined;
function render(){
 const s=settings();$('revision-value').textContent=format(s.revisionWeeks)+' weeks';
 try{
  const r=calculateSchedule(s);result=r;$('schedule-error').hidden=true;
  $('base-finish').textContent=format(r.baseline.finish)+' wk';$('new-finish').textContent=format(r.scenario.finish)+' wk';$('extra-cost').textContent='+'+format(r.extraCost);$('cost-split').textContent=format(r.extraDirect)+' direct + '+format(r.extraOverhead)+' coordination';
  const points:Record<string,[number,number]>=s.sequence==='parallel'?{A:[54,105],B:[155,47],C:[155,163],D:[262,105],E:[365,105],F:[466,105]}:{A:[44,105],B:[128,105],C:[212,105],D:[296,105],E:[380,105],F:[464,105]};
  const records=r.scenario.records;
  const edges=records.flatMap(t=>t.predecessors.map(p=>{const a=points[p],b=points[t.id];return '<path d="M'+(a[0]+31)+' '+a[1]+' L'+(b[0]-34)+' '+b[1]+'" stroke="#91ad9d" stroke-width="2.5" fill="none" marker-end="url(#arrow)"/>';})).join('');
  const labels=['Concept','Illustration','Editing','Assembly','Review','Opening'];
  $('sequence-diagram').innerHTML='<svg viewBox="0 0 515 210" role="img" aria-label="Exhibition activity sequence"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="#91ad9d"/></marker></defs>'+edges+records.map((t,i)=>{const [x,y]=points[t.id];return '<g><rect x="'+(x-32)+'" y="'+(y-28)+'" width="64" height="56" rx="9" fill="'+(t.id==='B'?'#315bb8':'#fcfbf4')+'" stroke="#a4b5a7"/><text x="'+x+'" y="'+(y-5)+'" text-anchor="middle" font-size="9" fill="'+(t.id==='B'?'white':'#253133')+'">'+labels[i]+'</text><text x="'+x+'" y="'+(y+10)+'" text-anchor="middle" font-size="12" font-weight="bold" fill="'+(t.id==='B'?'white':'#253133')+'">'+format(t.duration)+' wk</text></g>'}).join('')+'</svg>';
  const max=Math.max(1,r.scenario.finish,r.baseline.finish);
  const bar=(start:number,end:number,cls:string)=>'<div aria-hidden="true" class="bar '+cls+'" style="left:'+(100*start/max)+'%;width:'+(100*(end-start)/max)+'%"></div>';
  $('timeline').innerHTML='<div class="axis"><span>0</span><span>'+format(max/2)+'</span><span>'+format(max)+' wk</span></div>'+records.map((t,i)=>{const b=r.baseline.records[i];return '<div class="row"><span class="row-label">'+labels[i]+'</span><div class="rail" role="img" aria-label="'+labels[i]+': baseline '+format(b.start)+' to '+format(b.end)+' weeks, revised '+format(t.start)+' to '+format(t.end)+', total float '+format(t.slack)+' weeks">'+bar(b.start,b.end,'base')+bar(t.start,t.end,'revised')+bar(t.end,t.end+t.slack,'slack')+'</div></div>'}).join('');
  $('schedule-table').innerHTML='<caption>Revised earliest starts, finishes, total float and direct costs</caption><thead><tr><th>Activity</th><th>Start</th><th>Finish</th><th>Float</th><th>Critical?</th><th>Direct CU thousands</th></tr></thead><tbody>'+records.map(t=>'<tr><th scope="row">'+t.name+'</th><td>'+format(t.start)+'</td><td>'+format(t.end)+'</td><td>'+format(t.slack)+'</td><td>'+(t.critical?'Yes':'No')+'</td><td>'+format(t.direct)+'</td></tr>').join('')+'</tbody>';
 }catch(e){result=undefined;$('schedule-error').hidden=false;$('schedule-error').textContent=e instanceof Error?e.message:'Check inputs';for(const id of ['base-finish','new-finish','extra-cost'])$(id).textContent='—';for(const id of ['cost-split','timeline','sequence-diagram','schedule-table'])$(id).textContent='';}
}
for(const el of [input('sequence'),input('revision'),input('overhead'),...durations,...costs])el.addEventListener('input',render);
$('schedule-reset').addEventListener('click',()=>{input('sequence').value=defaults.sequence;input('revision').value=String(defaults.revisionWeeks);input('overhead').value=String(defaults.overhead);durations.forEach((d,i)=>{d.value=String(defaults.values[i].duration);costs[i].value=String(defaults.values[i].cost)});render()});
$('schedule-export').addEventListener('click',()=>{if(!result)return;const url=URL.createObjectURL(new Blob([JSON.stringify({status:'Fictional exhibition educational scenario',units:'weeks, CU thousands',input:settings(),calculation:result},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='exhibition-schedule.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
render();
