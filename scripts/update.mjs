import {mkdir,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {APISH_KEY}=process.env;
if(!APISH_KEY)throw Error('Falta configurar APISH_KEY.');
let {TOURNAMENT_ID,STAGE_ID,LEAGUE_NAME,SEASON_LABEL,SEASON_START}=process.env;
const base='https://api.api.sh/flashscore/v1/';
async function api(route,params){
  const url=new URL(route,base);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  const response=await fetch(url,{headers:{'x-api-key':APISH_KEY},signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error(`API.SH: ${route} devolvió HTTP ${response.status}`);
  const body=await response.json();if(body.success===false)throw Error(`API.SH: error en ${route}`);return body;
}
// Si no se indican identificadores, localizar la liga a partir de un club de referencia.
if(!TOURNAMENT_ID||!STAGE_ID){
  const reference=process.env.REFERENCE_TEAM_ID||'W8mj7MDD';
  const wanted=LEAGUE_NAME||'LaLiga';
  const result=await api('team/results',{team_id:reference,page:'0'});
  const match=result.matches?.find(m=>m.tournament?.league?.toLowerCase()===wanted.toLowerCase()&&m.tournament?.tournament_id&&m.tournament?.stage_id);
  if(!match)throw Error(`No se encontró ${wanted} para el club de referencia. Configura TOURNAMENT_ID y STAGE_ID manualmente.`);
  TOURNAMENT_ID=match.tournament.tournament_id;STAGE_ID=match.tournament.stage_id;LEAGUE_NAME=wanted;
  const date=new Date(match.start_time);if(Number.isNaN(+date))throw Error('Fecha de temporada no válida.');
  const year=date.getUTCFullYear()-(date.getUTCMonth()<6?1:0);
  SEASON_START=SEASON_START||`${year}-07-01`;SEASON_LABEL=SEASON_LABEL||`${year}/${String(year+1).slice(-2)}`;
}
for(const [k,v] of Object.entries({TOURNAMENT_ID,STAGE_ID,LEAGUE_NAME,SEASON_LABEL,SEASON_START})){
  if(!v)throw Error(`Falta configurar ${k}`);
}
if(!/^\d{4}-\d{2}-\d{2}$/.test(SEASON_START)||Number.isNaN(Date.parse(SEASON_START)))throw Error('SEASON_START debe ser una fecha ISO.');
const cutoff=new Date(SEASON_START+'T00:00:00Z');cutoff.setUTCFullYear(cutoff.getUTCFullYear()-2);
function team(t){return {id:String(t.id),name:String(t.name),short:String(t.short_name||t.name).slice(0,4),logo:typeof t.logo==='string'&&t.logo.startsWith('https://')?t.logo:''};}
function normalizeTable(body){
  const rows=body.groups?.[0]?.rows;if(!Array.isArray(rows)||!rows.length)throw Error('Clasificación vacía o formato desconocido.');
  return rows.map(r=>{
    const goals=String(r.goals).split(':').map(Number);
    if(goals.length!==2||goals.some(n=>!Number.isFinite(n))||!r.team?.id)throw Error('Fila de clasificación no válida.');
    return {position:Number(r.position),team:team(r.team),played:Number(r.played),w:Number(r.wins),d:Number(r.draws),l:Number(r.losses),gf:goals[0],ga:goals[1],points:Number(r.points)};
  });
}
function normalizeMatch(m){
  if(!m.id||!m.home_team?.id||!m.away_team?.id||m.home_score==null||m.away_score==null||!m.start_time||Number.isNaN(Date.parse(m.start_time)))return null;
  const date=new Date(m.start_time);if(date<cutoff)return null;
  const startMonth=Number(SEASON_START.slice(5,7))-1;
  const year=date.getUTCFullYear()-(date.getUTCMonth()<startMonth?1:0);
  return {id:String(m.id),date:m.start_time,season:SEASON_LABEL.includes('/')?`${year}/${String(year+1).slice(-2)}`:String(year),home:team(m.home_team),away:team(m.away_team),hs:Number(m.home_score),as:Number(m.away_score),leagueId:String(m.tournament?.tournament_id||'')};
}
const standings={};
for(const type of ['overall','home','away'])standings[type]=normalizeTable(await api('standings',{tournament_id:TOURNAMENT_ID,stage_id:STAGE_ID,type}));
const all=new Map();const teams=standings.overall.map(r=>r.team);
// Cada página de resultados incluye todas las competiciones del club.
for(let i=0;i<teams.length;i+=4){
  await Promise.all(teams.slice(i,i+4).map(async t=>{
    let page=0;
    while(page!==null&&page<8){
      const body=await api('team/results',{team_id:t.id,page:String(page)});
      if(!Array.isArray(body.matches))throw Error('Formato de resultados desconocido.');
      for(const raw of body.matches){const m=normalizeMatch(raw);if(m)all.set(m.id,m);}
      const oldest=body.matches.at(-1)?.start_time;
      if(!oldest||new Date(oldest)<cutoff||body.next_page==null)break;
      page=Number(body.next_page);if(!Number.isInteger(page))break;
      if(page>=8)throw Error(`Historial incompleto para ${t.name}. Amplía el límite de páginas.`);
    }
  }));
}
const history=[...all.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
const matches=history.filter(m=>m.leagueId===String(TOURNAMENT_ID));
if(standings.overall.some(r=>r.played>0)&&!matches.length)throw Error('No se encontraron partidos de la temporada actual. Revisa los identificadores.');
const snapshot={league:LEAGUE_NAME,season:SEASON_LABEL,source:'flashscore',updated:new Date().toISOString(),standings,matches,history};
await mkdir(path.join(root,'site'),{recursive:true});
const target=process.env.OUTPUT_FILE||path.join(root,'site','snapshot.json');
await writeFile(target+'.tmp',JSON.stringify(snapshot));await rename(target+'.tmp',target);
console.log(`Datos actualizados. ${teams.length} clubes, ${matches.length} partidos de liga y ${history.length} resultados históricos.`);
