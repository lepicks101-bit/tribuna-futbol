import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const key=process.env.APISH_KEY;if(!key)throw Error('Falta APISH_KEY.');
async function api(route,params){
  const u=new URL(route,'https://api.api.sh/flashscore/v1/');for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  const r=await fetch(u,{headers:{'x-api-key':key},signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error(`API.SH HTTP ${r.status}`);return r.json();
}
const found=await api('search',{q:'Universitario',type:'teams',sport:'football'});
const club=(found.results||[]).find(t=>t.type==='Team'&&/per[uú]/i.test(t.country)&&/universitario/i.test(t.name)&&!/women|femen|u20|reserve/i.test(t.name));
if(!club){console.log('Resultados de búsqueda:',JSON.stringify((found.results||[]).map(t=>({name:t.name,country:t.country,type:t.type})).slice(0,25)));throw Error('No se encontró Universitario de Perú.');}
const r=await api('team/results',{team_id:club.id,page:'0'});
const match=(r.matches||[]).find(m=>/per[uú]/i.test(m.tournament?.country||'')&&/liga 1|primera divisi[oó]n/i.test(m.tournament?.league||'')&&m.tournament?.stage_id);
if(!match)throw Error('No se encontró la Liga 1 de Perú.');
const year=new Date(match.start_time).getUTCFullYear();
execFileSync(process.execPath,[fileURLToPath(new URL('./update.mjs',import.meta.url))],{stdio:'inherit',env:{...process.env,TOURNAMENT_ID:match.tournament.tournament_id,STAGE_ID:match.tournament.stage_id,LEAGUE_NAME:'Liga 1 · Perú',SEASON_LABEL:String(year),SEASON_START:`${year}-01-01`,OUTPUT_FILE:fileURLToPath(new URL('../site/peru.json',import.meta.url))}});
