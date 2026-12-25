import {readFile,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const file=path.join(root,'site','agenda.json');
if(!process.env.APISH_KEY)throw Error('Falta APISH_KEY.');
let previous={days:{}};
try{previous=JSON.parse(await readFile(file,'utf8'))||previous;}catch{}
const days={...previous.days};
const today=new Date();
const dateAt=offset=>{const d=new Date(today);d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)};
const team=t=>({id:String(t?.id||''),name:String(t?.name||'Por confirmar'),short:String(t?.short_name||t?.name||'').slice(0,4),logo:typeof t?.logo==='string'&&t.logo.startsWith('https://')?t.logo:''});
const offsets=process.env.FETCH_NEIGHBORS==='true'?[-1,0,1]:[0];
for(const offset of offsets){
  const date=dateAt(offset),url=new URL('https://api.api.sh/flashscore/v1/matches');
  url.searchParams.set('sport','football');url.searchParams.set('date',date);
  const res=await fetch(url,{headers:{'x-api-key':process.env.APISH_KEY},signal:AbortSignal.timeout(120000)});
  if(!res.ok)throw Error(`Agenda ${date}: API.SH HTTP ${res.status}`);
  const body=await res.json();if(!Array.isArray(body.matches)||body.success===false)throw Error('Formato de agenda no válido.');
  days[date]=body.matches.filter(m=>m.id&&m.start_time&&!Number.isNaN(Date.parse(m.start_time))).map(m=>({
    id:String(m.id),date:m.start_time,status:String(m.status||'scheduled'),home:team(m.home_team),away:team(m.away_team),
    hs:m.home_score??null,as:m.away_score??null,league:String(m.tournament?.league||m.tournament?.name||'Otras competiciones'),
    country:String(m.tournament?.country||''),url:typeof m.url==='string'&&m.url.startsWith('https://www.flashscore.com/')?m.url:''
  }));
}
for(const date of Object.keys(days))if(date<dateAt(-30)||date>dateAt(1))delete days[date];
const output={source:'flashscore',updated:new Date().toISOString(),today:dateAt(0),days};
await writeFile(file+'.tmp',JSON.stringify(output));await rename(file+'.tmp',file);
console.log(`Agenda publicada: ${Object.keys(days).length} días, ${Object.values(days).reduce((n,ms)=>n+ms.length,0)} partidos.`);
