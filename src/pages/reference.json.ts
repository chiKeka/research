import type { APIRoute } from 'astro';
import { concepts, frameworkRecords, projectRecords, writingRecords, majorRoutes } from '../lib/content-catalog';
import ledger from '../data/ledger.json';
import { archivedMedia } from '../data/writing.mjs';
import { author } from '../data/author.mjs';
export const GET: APIRoute = async ({site}) => {
  const origin=site!;
  const abs=(href:string)=>new URL(href,origin).href;
  const all=(c:{href:string;sourceUrl?:string})=>({...c,href:abs(c.href),...(c.sourceUrl?{sourceUrl:abs(c.sourceUrl)}:{})});
  const meta=ledger as {source?:{url:string;commit_short:string};snapshot?:{source_as_of?:string;id?:string};updated:string};
  const data={name:'Bruno Chikeka — Research',author:{...author,href:abs('/about'),cv:abs('/about/cv'),cvPdf:abs('/bruno-chikeka-public-cv.pdf')},reference:abs('/reference'),concepts:concepts.map(c=>({...all(c),...('contentUrl' in c?{contentUrl:abs(c.contentUrl),poster:abs(c.poster)}:{})})),routes:majorRoutes.map(all),frameworks:frameworkRecords.map(all),projects:projectRecords.map(p=>({...all(p),visualUrl:abs(p.visualUrl),...(p.researchUrl?{researchUrl:abs(p.researchUrl)}:{}),...(p.extraLinks?{extraLinks:p.extraLinks.map(l=>({...l,href:abs(l.href)}))}:{})})),writing:(await writingRecords()).map(all),archivedMedia,ledger:{mirror:abs('/ledger'),asOf:meta.snapshot?.source_as_of??meta.updated,source:meta.source??null,canonical:'https://github.com/chiKeka/ledger',observatory:'https://ledger.brunochikeka.com/observatory.html'}};
  return new Response(JSON.stringify(data,null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});
};
