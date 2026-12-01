import { DEFAULT, METHOD_NAMES, METHOD_PROFILES, PPP_SCOPE, COMPONENTS, calculate, gap, sensitivity, breakeven } from './vfm-model.mjs';
const byId=(id:string)=>document.getElementById(id)!;
const form=byId('vfm-form') as HTMLFormElement, comparator=byId('comparator') as HTMLSelectElement, quick=byId('quick-retention') as HTMLInputElement;
const scope=byId('ppp-scope') as HTMLSelectElement,currency=byId('currency') as HTMLInputElement,editor=byId('editor-comparator') as HTMLSelectElement;
const methodName=(id:string,pppScope:string)=>id==='p3'?(PPP_SCOPE as Record<string,string>)[pppScope]:(METHOD_NAMES as Record<string,string>)[id];
const fields=[...form.querySelectorAll<HTMLInputElement>('input[data-global],input[data-method]')];
const colors:Record<string,string>={capital:'#315bb8',serviceCapital:'#678eb7',operations:'#8cae9a',renewals:'#d1bc8e',oversight:'#aeb4a6',retained:'#b65e3c',transferred:'#7c6754'};
const labels:Record<string,string>={capital:'Direct capital',serviceCapital:'Capital recovery',operations:'Operations',renewals:'Renewals',oversight:'Public oversight',retained:'Retained risk',transferred:'Priced transferred risk'};
const fmt=(x:number,d=2)=>Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const signed=(x:number)=> (x>0?'+':'')+fmt(x);
const el=(tag:string,cls?:string,text?:string)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const ns='http://www.w3.org/2000/svg';
function svgEl(tag:string,attrs:Record<string,string|number>,text?:string){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e}
let latest:any=null;
function read(){
 const a=structuredClone(DEFAULT);
 if(!currency.checkValidity()||currency.value.trim()!==currency.value)throw Error('Currency / unit label');
 a.currency=currency.value;a.pppScope=scope.value;
 for(const f of fields){
  if(!f.checkValidity()||f.value==='')throw Error((f.dataset.method?methodName(f.dataset.method,a.pppScope)+': ':'')+(f.closest('label')?.childNodes[0]?.textContent?.trim()??'input'));
  if(f.dataset.global)(a as any)[f.dataset.global]=f.valueAsNumber;
  else if(f.dataset.method&&f.dataset.key)(a.methods as any)[f.dataset.method][f.dataset.key]=f.valueAsNumber;
 }
 return a;
}
function displayTable(target:HTMLElement,header:string[],rows:(string|number)[][]){
 const body=el('tbody'),head=el('thead'),h=el('tr');for(const s of header){const th=el('th',undefined,s);th.setAttribute('scope','col');h.append(th)}head.append(h);
 for(const row of rows){const tr=el('tr');row.forEach((x,i)=>{const cell=el(i===0?'th':'td',undefined,typeof x==='number'?fmt(x):x);if(i===0)cell.setAttribute('scope','row');tr.append(cell)});body.append(tr)}
 target.querySelector('thead')?.remove();target.querySelector('tbody')?.remove();target.append(head,body);
}
function renderBars(r:any,c:string){
 const box=byId('npv-bars'),legend=byId('legend');box.replaceChildren();legend.replaceChildren();
 const max=Math.max(r.methods[c].npv,r.methods.p3.npv,1e-10);
 for(const id of [c,'p3']){
  const m=r.methods[id],row=el('div','vfm-bar-row'),head=el('div','vfm-bar-head');head.append(el('span',undefined,methodName(id,r.pppScope)),el('strong',undefined,fmt(m.npv)+'m'));const track=el('div','vfm-bar-track');
  track.setAttribute('role','img');track.setAttribute('aria-label',Object.entries(m.npvBy).map(([k,v])=>labels[k]+': '+fmt(Number(v))).join(', '));
  for(const k of COMPONENTS){const v=m.npvBy[k];if(v===0)continue;const seg=el('div','vfm-bar-seg');seg.style.width=100*v/max+'%';seg.style.background=colors[k];seg.title=labels[k]+': '+fmt(v)+'m';track.append(seg)}
  row.append(head,track);box.append(row);
 }
 for(const k of COMPONENTS){const item=el('span'),sw=el('i');sw.style.background=colors[k];item.append(sw,document.createTextNode(labels[k]));legend.append(item)}
 const g=gap(r,c),base=r.methods[c].npv,pct=base>0?100*g/base:null;
 byId('gap-value').textContent=signed(g)+'m';
 byId('cash-basis').textContent='Millions of '+r.currency+' · present value at end of '+r.baseYear+' (t = 0)';
 byId('gap-pct').textContent=pct===null?'Percentage gap unavailable (comparator is zero).':signed(pct)+'% of conventional PV';
 byId('gap-copy').textContent=Math.abs(g)<.0005?'The options have equal modelled fiscal costs.':g>0?'P3 has lower modelled fiscal cost.':'Conventional delivery has lower modelled fiscal cost.';
}
function renderCash(r:any,c:string){
 const svg=byId('cashflow'),l=62,top=28,bottom=270,right=780;svg.replaceChildren();
 const cr=r.methods[c].rows,pr=r.methods.p3.rows,max=Math.max(1,...cr.map((x:any)=>x.total),...pr.map((x:any)=>x.total)),x=(year:number)=>l+(right-l)*(year-1)/Math.max(1,r.years-1),y=(v:number)=>bottom-v/max*(bottom-top);
 const lastBuild=x(r.constructionYears),next=x(Math.min(r.years,r.constructionYears+1)),boundary=(lastBuild+next)/2;
 svg.append(svgEl('rect',{x:l,y:top,width:Math.max(0,boundary-l),height:bottom-top,fill:'#c8d5c5',opacity:.45}),svgEl('line',{x1:boundary,x2:boundary,y1:top,y2:bottom,stroke:'#83988a','stroke-width':1,'stroke-dasharray':'4 3'}));
 for(let i=0;i<=4;i++){const v=max*i/4,yy=y(v);svg.append(svgEl('line',{x1:l,x2:right,y1:yy,y2:yy,stroke:'#c4cec2','stroke-width':1}),svgEl('text',{x:l-7,y:yy+4,fill:'#405448','font-size':12,'text-anchor':'end'},new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(v)))}
 for(const j of new Set([1,r.constructionYears,r.years,...Array.from({length:Math.ceil(r.years/5)},(_,i)=>5*(i+1)).filter(j=>j<=r.years)])){svg.append(svgEl('text',{x:x(j),y:bottom+19,fill:'#405448','font-size':11,'text-anchor':'middle'},String(r.baseYear+j)))}
 svg.append(svgEl('text',{x:(l+right)/2,y:304,'text-anchor':'middle',fill:'#405448','font-size':12},'Calendar year • nominal millions of '+r.currency));
 for(const [rs,col] of [[cr,'#315bb8'],[pr,'#b65e3c']] as [any[],string][]){svg.append(svgEl('polyline',{points:rs.map(a=>x(a.year)+','+y(a.total)).join(' '),fill:'none',stroke:col,'stroke-width':3,'stroke-linejoin':'round'}));for(const a of rs){const circle=svgEl('circle',{cx:x(a.year),cy:y(a.total),r:2.5,fill:col});circle.append(svgEl('title',{},String(r.baseYear+a.year)+': '+fmt(a.total)+'m '+r.currency));svg.append(circle)}}
 byId('cashflow-legend').textContent='Blue: '+methodName(c,r.pppScope)+' · Terracotta: '+methodName('p3',r.pppScope)+' · shaded = construction';
 displayTable(byId('totals-table'),['Method',...COMPONENTS.map(k=>labels[k]),'Total PV'],Object.entries(r.methods).map(([id,m]:[string,any])=>[methodName(id,r.pppScope),...COMPONENTS.map(k=>m.npvBy[k]),m.npv]));
 const fin=r.methods.p3.financing;displayTable(byId('finance-table'),['P3 financed component','Debt at completion','Equity proxy at completion','Annual nominal recovery'],[['Base capital',fin.base.debt,fin.base.equity,fin.base.payment],['Priced construction risk',fin.transferredConstructionRisk.debt,fin.transferredConstructionRisk.equity,fin.transferredConstructionRisk.payment],['Total',fin.base.debt+fin.transferredConstructionRisk.debt,fin.base.equity+fin.transferredConstructionRisk.equity,fin.base.payment+fin.transferredConstructionRisk.payment]]);
 displayTable(byId('cashflow-table'),['Calendar year',methodName(c,r.pppScope)+' nominal','PPP nominal',methodName(c,r.pppScope)+' PV','PPP PV'],cr.map((a:any,i:number)=>[String(r.baseYear+a.year),a.total,pr[i].total,a.pv,pr[i].pv]));
}
function renderSensitivity(a:any,r:any,c:string){
 const base=gap(r,c),rows=sensitivity(a,c),box=byId('tornado');box.replaceChildren();const extent=Math.max(.001,...rows.flatMap(s=>[Math.abs(s.low-base),Math.abs(s.high-base)]));const coord=(x:number)=>50+50*(x-base)/extent;
 box.append(el('p','eyebrow','Baseline gap '+signed(base)+'m · center line'));
 for(const v of rows){const row=el('div','tornado-row'),label=el('div',undefined,v.label);label.append(el('small',undefined,v.change));const track=el('div','tornado-track'),mid=el('i','tornado-base');mid.style.left='50%';const band=el('div','tornado-band');const lo=Math.min(coord(v.low),coord(v.high)),hi=Math.max(coord(v.low),coord(v.high));band.style.left=lo+'%';band.style.width=(hi-lo)+'%';track.append(mid,band);track.setAttribute('aria-hidden','true');const values=el('span','tornado-ends',signed(v.low)+' / '+signed(v.high)+'m');values.title='Gap at lower / higher input';row.append(label,track,values);box.append(row)}
 const b=breakeven(a,c);byId('break-even').textContent=b.kind==='flat'?'Break-even capital factor: no sensitivity to base capital.':b.kind==='negative'?'Break-even: P3 cannot match comparator cost at a zero or positive capital factor.':b.value>300?'Break-even P3 base capital factor '+fmt(b.value,1)+'% (outside allowed range).':'Break-even P3 base capital factor '+fmt(b.value,1)+'% of shared base.';
}
function renderRisk(a:any,c:string){
 const box=byId('risk-bars');box.replaceChildren();
 for(const risk of ['construction','operation']){box.append(el('h3',undefined,risk==='construction'?'Construction event':'Annual operating event'));
  for(const id of [c,'p3']){const retain=a.methods[id][risk+'Retention'],row=el('div','risk-row'),lab=el('div','risk-label');lab.append(el('span',undefined,methodName(id,a.pppScope)),el('span',undefined,fmt(retain,0)+'% retained / '+fmt(100-retain,0)+'% transferred'));const bar=el('div','risk-track'),left=el('span','risk-retained'),right=el('span','risk-transferred');left.style.width=retain+'%';right.style.width=(100-retain)+'%';bar.append(left,right);row.append(lab,bar);box.append(row)}
 }
 box.append(el('p','note','Terracotta: public retained share · Green: transferred share, which is separately priced.'));
}
function invalidate(reason:string){
 latest=null;byId('invalid').hidden=false;byId('invalid').textContent='Correct this assumption: '+reason+'. No calculation is shown until every input is valid.';(byId('export') as HTMLButtonElement).disabled=true;
 for(const id of ['npv-bars','legend','cashflow','cashflow-legend','tornado','risk-bars'])byId(id).replaceChildren();
 for(const id of ['totals-table','cashflow-table','finance-table']){byId(id).querySelector('thead')?.remove();byId(id).querySelector('tbody')?.remove()}
 for(const id of ['gap-value','gap-pct','gap-copy','break-even'])byId(id).textContent='—';
}
function update(){
 try{const a=read(),c=comparator.value,r=calculate(a);latest={assumptions:a,comparator:c,results:r,scope:'Educational expected public fiscal cost model, nominal year-end units in millions; not a procurement decision.'};byId('invalid').hidden=true;(byId('export') as HTMLButtonElement).disabled=false;renderBars(r,c);renderCash(r,c);renderSensitivity(a,r,c);renderRisk(a,c)}
 catch(e){invalidate(e instanceof Error?e.message:'Invalid assumptions')}
}
const retained=form.querySelector<HTMLInputElement>('input[data-method=p3][data-key=constructionRetention]')!;
quick.addEventListener('input',()=>{retained.value=quick.value;byId('quick-value').textContent=quick.value+'%';update()});
retained.addEventListener('input',()=>{if(retained.checkValidity()){quick.value=retained.value;byId('quick-value').textContent=retained.value+'%'}});
function showProfile(){
 editor.value=comparator.value;
 byId('comparator-note').textContent=(METHOD_PROFILES as Record<string,{note:string}>)[comparator.value].note;
 document.querySelectorAll<HTMLElement>('[data-profile]').forEach(p=>{p.hidden=p.dataset.profile!=='p3'&&p.dataset.profile!==comparator.value});
 const p3=document.querySelector('[data-profile=p3] h3');if(p3)p3.textContent=methodName('p3',scope.value);
}
fields.forEach(f=>f.addEventListener('input',update));currency.addEventListener('input',update);
comparator.addEventListener('change',()=>{showProfile();update()});editor.addEventListener('change',()=>{comparator.value=editor.value;showProfile();update()});scope.addEventListener('change',()=>{showProfile();update()});
form.addEventListener('submit',e=>e.preventDefault());
byId('reset').addEventListener('click',()=>{HTMLFormElement.prototype.reset.call(form);quick.value=String(DEFAULT.methods.p3.constructionRetention);byId('quick-value').textContent=quick.value+'%';showProfile();update()});
byId('export').addEventListener('click',()=>{if(!latest)return;const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='p3-vfm-screening-scenario.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
showProfile();update();
