const BASE='https://api.api.sh/flashscore/v1/';
const ORIGIN='https://lepicks101-bit.github.io';
const calendarCountries=new Set(['Peru','Perú','Brazil','Brasil','Argentina','Chile','Colombia','Ecuador','Uruguay','Paraguay','Bolivia','Venezuela','USA','United States','Mexico','México']);
const cleanTeam=t=>({id:String(t.id),name:String(t.name),short:String(t.short_name||t.name).slice(0,4),logo:typeof t.logo==='string'&&t.logo.startsWith('https://')?t.logo:''});
const json=(body,status=200,ttl=0)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':ORIGIN,'Cache-Control':ttl?`public, max-age=${ttl}`:'no-store','Vary':'Origin'}});
async function api(env,route,params){
  const url=new URL(route,BASE);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  const r=await fetch(url,{headers:{'x-api-key':env.APISH_KEY},signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error(`El proveedor respondió HTTP ${r.status}.`);
  const data=await r.json();if(data.success===false)throw Error('El proveedor no pudo completar la consulta.');return data;
}
function game(m){
  if(!m.id||!m.home_team?.id||!m.away_team?.id||m.home_score==null||m.away_score==null||!m.start_time||Number.isNaN(Date.parse(m.start_time)))return null;
  return {id:String(m.id),date:m.start_time,home:cleanTeam(m.home_team),away:cleanTeam(m.away_team),hs:Number(m.home_score),as:Number(m.away_score),tournament:m.tournament||{}};
}
function seasonStart(date,country){const d=new Date(date),month=calendarCountries.has(country)?0:6;return new Date(Date.UTC(d.getUTCFullYear()-(d.getUTCMonth()<month?1:0),month,1));}
function seasonLabel(date,country){const y=seasonStart(date,country).getUTCFullYear();return calendarCountries.has(country)?String(y):`${y}/${String(y+1).slice(-2)}`;}
function table(data){
  const rows=data.groups?.[0]?.rows;if(!Array.isArray(rows)||!rows.length)throw Error('La competición no tiene una clasificación disponible.');
  return rows.map(r=>{const g=String(r.goals).split(':').map(Number);if(!r.team?.id||g.length!==2||g.some(n=>!Number.isFinite(n)))throw Error('Clasificación no disponible.');return {position:Number(r.position),team:cleanTeam(r.team),played:Number(r.played),w:Number(r.wins),d:Number(r.draws),l:Number(r.losses),gf:g[0],ga:g[1],points:Number(r.points)};});
}
async function results(env,id,max=6,cutoff=null){
  const all=[];let page=0;
  for(let i=0;i<max;i++){
    const r=await api(env,'team/results',{team_id:id,page:String(page)});if(!Array.isArray(r.matches))throw Error('Resultados no disponibles.');
    all.push(...r.matches.map(game).filter(Boolean));
    if(r.next_page==null||!r.matches.length||(cutoff&&Date.parse(r.matches.at(-1).start_time)<+cutoff))break;
    const next=Number(r.next_page);if(!Number.isInteger(next)||next<=page)break;page=next;
  }return all;
}
const leagueLike=t=>t?.tournament_id&&t?.stage_id&&t?.league&&!/cup|copa|friendly|amistos|super cup|supercopa|champions league|europa league|conference league/i.test(t.league);
async function compare(env,home,away){
  const [a,b]=await Promise.all([results(env,home,4),results(env,away,4)]);
  const shared=new Set(b.filter(m=>leagueLike(m.tournament)).map(m=>m.tournament.tournament_id));
  const chosen=a.find(m=>leagueLike(m.tournament)&&shared.has(m.tournament.tournament_id))||a.find(m=>leagueLike(m.tournament));
  if(!chosen)throw Error('No se encontró una liga con clasificación para el club local.');
  const t=chosen.tournament,country=t.country||'',start=seasonStart(new Date(),country);start.setUTCFullYear(start.getUTCFullYear()-2);
  const tables={};for(const type of ['overall','home','away'])tables[type]=table(await api(env,'standings',{tournament_id:t.tournament_id,stage_id:t.stage_id,type}));
  const teamIds=tables.overall.map(r=>r.team.id);const all=new Map();
  for(const m of [...a,...b])all.set(m.id,m);
  const others=teamIds.filter(id=>id!==home&&id!==away);
  for(let i=0;i<others.length;i+=4){const batch=await Promise.all(others.slice(i,i+4).map(id=>results(env,id,1)));for(const m of batch.flat())all.set(m.id,m);}
  // Continuar el historial del local si las primeras páginas no cubren tres temporadas.
  if(a.length&&Date.parse(a.at(-1).date)>+start){
    const extra=await results(env,home,8,start);for(const m of extra)all.set(m.id,m);
  }
  const history=[...all.values()].filter(m=>Date.parse(m.date)>=+start).map(m=>({...m,season:seasonLabel(m.date,country)}));
  const matches=history.filter(m=>m.tournament.tournament_id===t.tournament_id);
  const selected=[a.flatMap(m=>[m.home,m.away]).find(t=>t.id===home),b.flatMap(m=>[m.home,m.away]).find(t=>t.id===away)];
  if(selected.some(t=>!t))throw Error('No hay resultados suficientes para uno de los clubes.');
  return {source:'flashscore',updated:new Date().toISOString(),league:t.league,season:seasonLabel(chosen.date,country),standings:tables,matches,history,comparisonTeams:selected,comparisonNote:shared.has(t.tournament_id)?'':'Los clubes no comparten una liga reciente. La clasificación corresponde al club local.'};
}
export default {
  async fetch(request,env,ctx){
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, OPTIONS'}});
    if(request.method!=='GET')return json({error:'Método no permitido.'},405);
    if(!env.APISH_KEY)return json({error:'Falta configurar la fuente de datos.'},503);
    const url=new URL(request.url),cache=caches.default;const cached=await cache.match(request);if(cached)return cached;
    try{
      let body,ttl;
      if(url.pathname==='/search'){
        const q=(url.searchParams.get('q')||'').trim();if(q.length<2||q.length>80)return json({error:'Escribe entre 2 y 80 caracteres.'},400);
        const r=await api(env,'search',{q,type:'teams',sport:'football'});
        body={teams:(r.results||[]).filter(t=>t.type==='Team'&&t.id).slice(0,25).map(t=>({...cleanTeam(t),country:t.country||''}))};ttl=3600;
      }else if(url.pathname==='/compare'){
        const h=url.searchParams.get('home')||'',a=url.searchParams.get('away')||'';
        if(!/^[A-Za-z0-9]{8}$/.test(h)||!/^[A-Za-z0-9]{8}$/.test(a)||h===a)return json({error:'Selecciona dos clubes válidos.'},400);
        body=await compare(env,h,a);ttl=21600;
      }else return json({error:'Ruta no encontrada.'},404);
      const response=json(body,200,ttl);ctx.waitUntil(cache.put(request,response.clone()));return response;
    }catch(e){return json({error:e.message||'No se pudo consultar la fuente.'},502);}
  }
};
