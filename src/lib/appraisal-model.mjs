import {discountValue,economicFromPresentValues} from './evidence-arithmetic.mjs';
// Clean-room illustrative economics and fiscal cashflow; explicitly separate perspectives.
export const defaults={years:20,discount:4,capital:80,operation:3,renewal:15,renewalYear:12,benefit:12,realization:80,delay:2,ramp:3,fiscalCapital:60,fiscalOperation:4,fiscalRenewal:8,fiscalRenewalYear:12,fiscalReceipt:1.5,fiscalInflation:2,annualBudget:12,yearZeroBudget:70};
const num=(v,min,max)=>{if(!Number.isFinite(v)||v<min||v>max)throw Error('Use finite values within the stated input ranges.');return v};
const whole=(v,min,max)=>{num(v,min,max);if(!Number.isInteger(v))throw Error('Use whole years for timing.');return v};
export function calculateAppraisal(i){
 const years=whole(i.years,1,50),discount=num(i.discount,0,30)/100,capital=num(i.capital,0,1e9),operation=num(i.operation,0,1e9),renewal=num(i.renewal,0,1e9),renewalYear=whole(i.renewalYear,0,50),benefit=num(i.benefit,0,1e9),realization=num(i.realization,0,150)/100,delay=whole(i.delay,0,50),ramp=whole(i.ramp,1,50);
 const fc=num(i.fiscalCapital,0,1e9),fo=num(i.fiscalOperation,0,1e9),fre=num(i.fiscalRenewal,0,1e9),fry=whole(i.fiscalRenewalYear,0,50),fr=num(i.fiscalReceipt,0,1e9),inflation=num(i.fiscalInflation,-10,30)/100,ab=num(i.annualBudget,0,1e9),zb=num(i.yearZeroBudget,0,1e9);
 const run=factor=>{
  const records=Array.from({length:years+1},(_,year)=>{
   const cost=year===0?capital:operation+(year===renewalYear?renewal:0);
   const realization=year>delay?Math.min(1,(year-delay)/ramp)*factor:0;
   const grossBenefit=benefit*realization;
   return {year,cost,benefit:grossBenefit,realization,pvCost:discountValue(cost,discount,year),pvBenefit:discountValue(grossBenefit,discount,year)};
  });
  const pvCost=records.reduce((s,r)=>s+r.pvCost,0),pvBenefit=records.reduce((s,r)=>s+r.pvBenefit,0);
  return {records,...economicFromPresentValues(pvBenefit,pvCost)};
 };
 const economic=run(realization);
 const sensitivity=[0.5,1,1.5].map(f=>{const x=run(Math.min(1.5,realization*f));return {factor:Math.min(1.5,realization*f),npv:x.npv,bcr:x.bcr}});
 const fiscalRows=Array.from({length:years+1},(_,year)=>{
  const price=(1+inflation)**year;
  const outlay=year===0?fc:(fo+(year===fry?fre:0))*price;
  const receipt=year===0?0:fr*price;
  const budget=year===0?zb:ab,net=outlay-receipt;
  return {year,outlay,receipt,net,budget,excess:Math.max(net-budget,0)};
 });
 const fiscal={records:fiscalRows,totalOutlay:fiscalRows.reduce((s,r)=>s+r.outlay,0),totalReceipt:fiscalRows.reduce((s,r)=>s+r.receipt,0),netCash:fiscalRows.reduce((s,r)=>s+r.net,0),peakNet:Math.max(...fiscalRows.map(r=>r.net)),exceedYears:fiscalRows.filter(r=>r.excess>0).length};
 return {economic,sensitivity,fiscal};
}
