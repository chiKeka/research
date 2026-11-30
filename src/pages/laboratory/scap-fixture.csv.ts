import type {APIRoute} from 'astro';
import {scapCSV} from '../../data/temporal-fixtures.mjs';
export const GET:APIRoute=()=>new Response(scapCSV,{headers:{'Content-Type':'text/csv; charset=utf-8'}});
