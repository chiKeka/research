import type { APIRoute } from 'astro';
import { concepts, majorRoutes, writingRecords } from '../lib/content-catalog';
export const GET: APIRoute = async ({site}) => {
  const abs=(href:string)=>new URL(href,site!).href;
  const list=(items:{name:string;href:string;description:string}[])=>items.map(c=>'- ['+c.name+']('+abs(c.href)+'): '+c.description).join('\n');
  const text=['# Bruno Chikeka — Research','> Public research, named conceptual frameworks, visual explainers, published essays and a dated prediction ledger.','Use the source pages for context and attribution. Conceptual illustrations and synthetic scenarios are not measured estimates or forecast records. The forecast atlas is a mirror, not a live feed.','## Reference','- [Research reference]('+abs('/reference')+'): human-readable descriptions and source links.','- [Structured reference]('+abs('/reference.json')+'): JSON from the same public catalog.','## Visual concepts',...concepts.map(c=>'- ['+c.name+']('+abs(c.href)+'): '+c.medium+'. '+c.description+' '+c.status),'## Main collection',list(majorRoutes),'## Published essays',list(await writingRecords()),'## Canonical forecast data','- [Public ledger repository](https://github.com/chiKeka/ledger): authoritative public record.','- [Dedicated observatory](https://ledger-eosin-ten.vercel.app/observatory.html): visual presentation of the public ledger.',''].join('\n');
  return new Response(text,{headers:{'Content-Type':'text/plain; charset=utf-8'}});
};
