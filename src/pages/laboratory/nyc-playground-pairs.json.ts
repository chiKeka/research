import type {APIRoute} from 'astro';
import {nycJSON} from '../../data/temporal-fixtures.mjs';
export const GET:APIRoute=()=>new Response(nycJSON,{headers:{'Content-Type':'application/json; charset=utf-8'}});
