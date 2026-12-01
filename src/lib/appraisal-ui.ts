import {defaults,calculateAppraisal} from './appraisal-model.mjs';
const $=(id:string)=>document.getElementById(id)!;
const field=(id:string)=>$(id) as HTMLInputElement;
const keys=Object.keys(defaults) as Array<keyof typeof defaults>;
const format=(n:number)=>n.toLocaleString('en',{maximumFractionDigits:2});
const settings=()=>Object.fromEntries(keys.map(k=>[k,field(k).valueAsNumber])) as typeof defaults;
let result:ReturnType<typeof calculateAppraisal>|undefined;
const W=900,H=260,left=62,right=18,top=14,bottom=27;
const grid=(min:number,max:number,years:number)=>{
 const h=H-top-bottom,w=W-left-right,step=w/(years+1);
 const y=(v:number)=>top+(max-v)/(max-min)*h,x=(yr:number)=>left+(yr+.5)*step;
 let marks='';for(let k=0;k<=4;k++){const n=min+(max-min)*k/4;marks+='<line x1="'+left+'" y1="'+y(n)+'" x2="'+(W-right)+'" y2="'+y(n)+'" stroke="#c8cec1"/><text x="'+(left-7)+'" y="'+(y(n)+4)+'" text-anchor="end" font-size="10" fill="#59665d">'+format(n)+'</text>';}
 const labels=new Set([0,years,...Array.from({length:5},(_,i)=>Math.round(years*i/4))]);
 marks+=[...labels].sort((a,b)=>a-b).map(t=>'<text x="'+x(t)+'" y="'+(H-7)+'" text-anchor="middle" font-size="10" fill="#59665d">'+t+'</text>').join('');
 return {y,x,step,marks};
};
const svg=(label:string,content:string)=>'<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+label+'">'+content+'</svg>';
const bar=(x:number,y:number,w:number,h:number,fill:string,label:string)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+Math.max(0,h)+'" rx="2" fill="'+fill+'"><title>'+label+'</title></rect>';
function render(){
 const s=settings();for(const k of ['years','delay'] as const)$(k+'-out').textContent=format(s[k])+' years';$('realization-out').textContent=format(s.realization)+'%';
 const metric=(id:string,value:string)=>$(id).textContent=value;
 try{
  const r=calculateAppraisal(s);result=r;$('appraisal-error').hidden=true;( $('appraisal-export') as HTMLButtonElement).disabled=false;
  const e=r.economic,f=r.fiscal;
  metric('pv-benefit',format(e.pvBenefit)+'m');metric('pv-cost',format(e.pvCost)+'m');metric('npv',format(e.npv)+'m');metric('bcr',e.bcr===null?'N/A':format(e.bcr)+'×');
  const max=Math.max(1,...e.records.map(t=>t.benefit)),min=-Math.max(1,...e.records.map(t=>t.cost));const g=grid(min,max,s.years),zero=g.y(0),bw=g.step*.62;
  $('economic-chart').innerHTML=svg('Year-by-year real benefits above zero and costs below zero. See the calculation table for displayed values.',g.marks+'<line x1="'+left+'" x2="'+(W-right)+'" y1="'+zero+'" y2="'+zero+'" stroke="#243532" stroke-width="1.5"/><text x="'+(left-7)+'" y="'+(zero+4)+'" text-anchor="end" font-size="10" fill="#243532">0</text>'+e.records.map(t=>bar(g.x(t.year)-bw/2,g.y(t.benefit),bw,zero-g.y(t.benefit),'#315bb8','Year '+t.year+': real benefit '+format(t.benefit))+bar(g.x(t.year)-bw/2,zero,bw,g.y(-t.cost)-zero,'#b65e3c','Year '+t.year+': real cost '+format(t.cost))).join(''));
  $('sensitivity').innerHTML=r.sensitivity.map((v,i)=>'<div><span>'+['Lower','Current','Higher'][i]+' realization · '+format(v.factor*100)+'%</span><strong>'+format(v.npv)+'m</strong><span>Economic NPV</span></div>').join('');
  metric('fiscal-outlay',format(f.totalOutlay)+'m');metric('fiscal-receipt',format(f.totalReceipt)+'m');metric('exceed-years',String(f.exceedYears)+' / '+(s.years+1));metric('fiscal-summary','Total net nominal outlay: '+format(f.netCash)+'m CU. Peak single-year net outlay: '+format(f.peakNet)+'m CU. The budget comparison includes year 0.');
  const fg=grid(Math.min(0,...f.records.map(t=>t.net)),Math.max(1,...f.records.flatMap(t=>[t.net,t.budget])),s.years),fz=fg.y(0),fw=fg.step*.65;
  const points=f.records.map(t=>fg.x(t.year)+','+fg.y(t.budget)).join(' ');
  $('fiscal-chart').innerHTML=svg('Nominal net cash outlay by year, compared with the entered budget ceiling. See the table for displayed values.',fg.marks+'<line x1="'+left+'" x2="'+(W-right)+'" y1="'+fz+'" y2="'+fz+'" stroke="#243532" stroke-width="1.5"/>'+f.records.map(t=>bar(fg.x(t.year)-fw/2,Math.min(fz,fg.y(t.net)),fw,Math.abs(fg.y(t.net)-fz),t.excess>0?'#b65e3c':'#315bb8','Year '+t.year+': net '+format(t.net)+', budget '+format(t.budget))).join('')+'<polyline points="'+points+'" fill="none" stroke="#243532" stroke-width="2.5" stroke-dasharray="6 3"/>');
  $('economic-table').innerHTML='<caption>Real economic amounts (CU millions)</caption><thead><tr><th>Year</th><th>Resource cost</th><th>Benefit</th><th>PV cost</th><th>PV benefit</th></tr></thead><tbody>'+e.records.map(t=>'<tr><th scope="row">'+t.year+'</th><td>'+format(t.cost)+'</td><td>'+format(t.benefit)+'</td><td>'+format(t.pvCost)+'</td><td>'+format(t.pvBenefit)+'</td></tr>').join('')+'</tbody>';
  $('fiscal-table').innerHTML='<caption>Nominal fiscal amounts (CU millions)</caption><thead><tr><th>Year</th><th>Outlay</th><th>Receipts</th><th>Net</th><th>Ceiling</th><th>Excess</th></tr></thead><tbody>'+f.records.map(t=>'<tr><th scope="row">'+t.year+'</th><td>'+format(t.outlay)+'</td><td>'+format(t.receipt)+'</td><td>'+format(t.net)+'</td><td>'+format(t.budget)+'</td><td>'+format(t.excess)+'</td></tr>').join('')+'</tbody>';
 }catch(e){result=undefined;$('appraisal-error').hidden=false;metric('appraisal-error',e instanceof Error?e.message:'Check inputs');($('appraisal-export') as HTMLButtonElement).disabled=true;for(const id of ['pv-benefit','pv-cost','npv','bcr','fiscal-outlay','fiscal-receipt','exceed-years'])metric(id,'—');for(const id of ['economic-chart','sensitivity','fiscal-chart','fiscal-summary','economic-table','fiscal-table'])metric(id,'');}
}
keys.forEach(k=>field(k).addEventListener('input',render));
$('appraisal-reset').addEventListener('click',()=>{keys.forEach(k=>field(k).value=String(defaults[k]));render()});
$('appraisal-export').addEventListener('click',()=>{if(!result)return;const url=URL.createObjectURL(new Blob([JSON.stringify({status:'Fictional educational scenario; separate real economics and nominal fiscal cashflows',units:'CU millions',input:settings(),calculation:result},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='project-appraisal.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
render();
