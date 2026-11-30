import type {APIRoute} from 'astro';
import {validationReport} from '../../lib/lab-validation.mjs';
export const GET:APIRoute=()=>new Response(JSON.stringify(validationReport(),null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});
