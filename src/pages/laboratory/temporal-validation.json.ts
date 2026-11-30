import type {APIRoute} from 'astro';
import {temporalReport} from '../../lib/temporal-studies.mjs';
export const GET:APIRoute=()=>new Response(JSON.stringify(temporalReport(),null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});
