(() => {
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let data=TribunaDemo(), selected=['demo0','demo1'], timer, busy=false, logos=new Map();
  const notify=msg=>{ $('notice').textContent=msg;$('notice').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('notice').classList.remove('show'),4000); };
  const apiUrl=String(window.TRIBUNA_API_URL||'').replace(/\/$/,'');
  const suggestions=new Map(),searchCache=new Map(),searchTimers={},catalogs=[];
  const teamMap=()=>new Map([...data.standings.overall.map(r=>[r.team.id,r.team]),...(data.comparisonTeams||[]).map(t=>[t.id,t])]);
  const crest=t=>{const candidate=t.logo||logos.get(t.id)||'';const logo=typeof candidate==='string'&&candidate.startsWith('https://')?candidate:'';return `<span class="crest ${logo?'has-logo':''}" style="--crest:${/^#[0-9a-f]{6}$/i.test(t.color||'')?t.color:'#397958'}" aria-hidden="true">${esc((t.short||t.name.slice(0,3)).slice(0,4))}${logo?`<img src="${esc(logo)}" alt="" loading="lazy">`:''}</span>`};
  document.addEventListener('error',e=>{if(e.target?.tagName==='IMG'&&e.target.parentElement?.classList.contains('crest')){e.target.parentElement.classList.remove('has-logo');e.target.remove();}},true);
  const club=t=>`<span class="club">${crest(t)}<span>${esc(t.name)}</span></span>`;
  const rowClass=id=>id===selected[0]?'selected-home':id===selected[1]?'selected-away':'';
  const fmtDate=d=>{const date=new Date(d);return Number.isNaN(+date)?'—':new Intl.DateTimeFormat('es',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(date)};
  const sorted=arr=>[...arr].sort((a,b)=>new Date(b.date)-new Date(a.date));
  function result(m,id){const h=m.home.id===id;const a=h?m.hs:m.as,b=h?m.as:m.hs;return a>b?'G':a===b?'E':'P'}
  function recent(id,type,n){return sorted(data.matches.filter(m=>type==='home'?m.home.id===id:type==='away'?m.away.id===id:m.home.id===id||m.away.id===id)).slice(0,n).reverse().map(m=>result(m,id))}
  const badges=rs=>`<span class="results">${rs.map(r=>`<i class="result ${r==='G'?'win':r==='E'?'draw':'loss'}">${r}</i>`).join('')}${rs.length===0?'—':''}</span>`;
  const table=(headers,rows,cls='')=>rows.length?`<table class="${cls}"><thead><tr>${headers.map((h,i)=>`<th scope="col"${h==='Club'?' class="name"':''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`:'<div class="empty">No hay datos disponibles.</div>';
  function selectors(){
    const allTeams=new Map([...catalogs.flatMap(c=>c.standings.overall.map(r=>[r.team.id,r.team])),...teamMap()]);
    const teams=[...allTeams.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
    if(!teams.some(t=>t.id===selected[0]))selected[0]=teams[0]?.id;
    if(!teams.some(t=>t.id===selected[1])||selected[0]===selected[1])selected[1]=teams.find(t=>t.id!==selected[0])?.id;
    for(const [i,id] of ['home','away'].entries()){
      const t=teams.find(t=>t.id===selected[i]);$(id).value=t?.name||'';
      $(id+'-options').innerHTML=teams.map(t=>`<option value="${esc(t.name)}"></option>`).join('');
      for(const t of teams)suggestions.set(fold(t.name),t);
    }
  }
  function standings(type,target){
    const rows=data.standings[type].map(r=>`<tr class="${rowClass(r.team.id)}"><td class="rank">${esc(r.position)}</td><td class="name">${club(r.team)}</td><td>${r.played}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf-r.ga>0?'+':''}${r.gf-r.ga}</td><td class="points">${r.points}</td></tr>`);
    $(target).innerHTML=table(['#','Club','PJ','G','E','P','DG','Pts'],rows);
  }
  function formTable(type,n,target){
    const rows=data.standings.overall.map(r=>{
      const form=recent(r.team.id,type,n),points=form.reduce((s,v)=>s+(v==='G'?3:v==='E'?1:0),0);
      return {team:r.team,form,points};
    }).sort((a,b)=>b.points-a.points||b.form.length-a.form.length||a.team.name.localeCompare(b.team.name,'es'));
    $(target).innerHTML=table(['#','Club','Forma','Pts'],rows.map((r,i)=>`<tr class="${rowClass(r.team.id)}"><td class="rank">${i+1}</td><td class="name">${club(r.team)}</td><td>${badges(r.form)}</td><td class="points">${r.form.length?r.points:'—'}</td></tr>`));
  }
  function render(){
    const teams=teamMap();$('league').textContent=data.league;$('season').textContent='Temporada '+data.season;
    $('source').textContent=data.source==='demo'?'Datos de demostración':'Flashscore · '+fmtDate(data.updated);$('source').classList.toggle('connected',data.source!=='demo');
    $('comparison-note').textContent=data.comparisonNote||'';
    $('summary').innerHTML=selected.map((id,i)=>{const r=data.standings.overall.find(x=>x.team.id===id),t=teams.get(id);return t?`<article class="team-summary">${crest(t)}<div><h3>${esc(t.name)}</h3><p>${i===0?'Club local seleccionado':'Club visitante seleccionado'}</p></div><div class="summary-rank">${r?r.position+'º':'—'}<small>General</small></div></article>`:''}).join('');
    const meetings=sorted(data.history).filter(m=>(m.home.id===selected[0]&&m.away.id===selected[1])||(m.home.id===selected[1]&&m.away.id===selected[0]));
    $('h2h').innerHTML=table(['Fecha','Local','Resultado','Visitante','Temporada'],meetings.map(m=>`<tr><td class="date">${fmtDate(m.date)}</td><td class="name ${rowClass(m.home.id)}">${club(m.home)}</td><td><span class="score ${m.hs>m.as?'score-win':m.hs===m.as?'score-draw':'score-loss'}" title="${m.hs>m.as?'Victoria local':m.hs===m.as?'Empate':'Derrota local'}">${m.hs} – ${m.as}</span></td><td class="name away-name ${rowClass(m.away.id)}">${club(m.away)}</td><td>${esc(m.season)}</td></tr>`),'h2h-table');
    standings('overall','overall');standings('home','home-table');standings('away','away-table');
    formTable('overall',5,'form');formTable('home',4,'home-form');formTable('away',4,'away-form');
  }
  async function connect(){
    if(location.protocol==='file:')return true;
    if(busy)return false;
    busy=true;$('compare').disabled=true;$('compare').textContent='Cargando…';
    try{
      const res=await fetch('./snapshot.json',{cache:'no-cache',signal:AbortSignal.timeout(15000)});const next=await res.json();
      if(res.ok&&next===null)return true;
      if(!res.ok||!next?.standings?.overall?.length||!Array.isArray(next.matches)||!Array.isArray(next.history))throw Error('Datos publicados no disponibles.');
      data=next;logos=new Map();
      for(const m of [...next.matches,...next.history])for(const t of [m.home,m.away])if(t.logo&&!logos.has(t.id))logos.set(t.id,t.logo);
      selected=[next.standings.overall[0].team.id,next.standings.overall[1]?.team.id];
      selectors();render();return true;
    }catch(e){notify('No se pudo conectar. '+(e.message||'Inténtalo de nuevo.'));return false;}
    finally{busy=false;$('compare').disabled=false;$('compare').textContent='Comparar →';}
  }
  async function searchTeams(q){
    const key=fold(q);if(searchCache.has(key))return searchCache.get(key);
    const res=await fetch(apiUrl+'/search?q='+encodeURIComponent(q),{signal:AbortSignal.timeout(30000)});const body=await res.json();
    if(!res.ok)throw Error(body.error||'No se pudo buscar el club.');
    const teams=body.teams||[];searchCache.set(key,teams);
    for(const t of teams){suggestions.set(fold(t.name+' · '+t.country),t);if(!suggestions.has(fold(t.name)))suggestions.set(fold(t.name),t);}
    return teams;
  }
  for(const id of ['home','away'])$(id).addEventListener('input',()=>{
    clearTimeout(searchTimers[id]);const q=$(id).value.trim();if(!apiUrl||q.length<3)return;
    searchTimers[id]=setTimeout(async()=>{try{const teams=await searchTeams(q);if($(id).value.trim()!==q)return;
      $(id+'-options').innerHTML=teams.map(t=>`<option value="${esc(t.name+' · '+t.country)}"></option>`).join('');
    }catch{ /* La búsqueda se puede reintentar al comparar. */ }},450);
  });
  async function resolveTeam(value){
    const key=fold(value.trim());if(suggestions.has(key))return suggestions.get(key);
    if(apiUrl&&value.trim().length>=3){const teams=await searchTeams(value.trim());const exact=teams.filter(t=>fold(t.name)===key);if(exact.length===1)return exact[0];}
    throw Error('Selecciona un club de las sugerencias.');
  }
  $('compare').addEventListener('click',async()=>{
    if(busy)return;busy=true;$('compare').disabled=true;$('compare').textContent='Buscando…';
    try{
      const [h,a]=await Promise.all([resolveTeam($('home').value),resolveTeam($('away').value)]);
      if(h.id===a.id)throw Error('Elige dos clubes diferentes.');
      if(apiUrl){
        const res=await fetch(apiUrl+'/compare?home='+encodeURIComponent(h.id)+'&away='+encodeURIComponent(a.id),{signal:AbortSignal.timeout(120000)});const next=await res.json();
        if(!res.ok||!next.standings?.overall?.length)throw Error(next.error||'Comparación no disponible.');
        data=next;selected=[h.id,a.id];logos=new Map();
        for(const m of [...next.matches,...next.history])for(const t of [m.home,m.away])if(t.logo&&!logos.has(t.id))logos.set(t.id,t.logo);
        selectors();
      }else{
        const local=[data,...catalogs].find(c=>c.standings.overall.some(r=>r.team.id===h.id)&&c.standings.overall.some(r=>r.team.id===a.id));
        if(!local)throw Error('La búsqueda mundial aún no está conectada para estos clubes.');
        data=local;selected=[h.id,a.id];logos=new Map();
        for(const m of data.history)for(const t of [m.home,m.away])if(t.logo&&!logos.has(t.id))logos.set(t.id,t.logo);
        selectors();
      }
      render();notify('Comparación actualizada.');
    }catch(e){notify(e.message||'No se pudo comparar.');}
    finally{busy=false;$('compare').disabled=false;$('compare').textContent='Comparar →';}
  });
  $('settings').onclick=()=>{$('config-status').textContent=data.source==='demo'?'Actualmente se muestran datos de demostración.':'Última actualización publicada: '+fmtDate(data.updated);$('config').showModal()};
  $('refresh').onclick=async()=>{const ok=await connect();if(ok){$('config').close();notify(data.source==='demo'?'No hay datos en vivo publicados todavía.':'Datos publicados recargados.');}};
  let agenda=null;
  const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function renderAgenda(){
    if(!agenda)return;
    const date=$('agenda-date').value,query=fold($('agenda-search').value.trim());
    const games=(agenda.days[date]||[]).filter(m=>fold([m.league,m.country,m.home.name,m.away.name].join(' ')).includes(query)).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
    $('agenda-count').textContent=games.length+' partidos';
    $('agenda-note').textContent='Todos los partidos de fútbol disponibles para esta fecha · Horarios UTC · Actualizado '+fmtDate(agenda.updated);
    if(!games.length){$('agenda-list').innerHTML='<div class="empty">No hay partidos para esta fecha o búsqueda.</div>';return;}
    const groups=new Map();for(const m of games){const key=m.country+' · '+m.league;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);}
    $('agenda-list').innerHTML=[...groups].map(([label,ms])=>`<section class="agenda-group"><h3>${esc(label)}</h3>${ms.map(m=>{
      const time=new Intl.DateTimeFormat('es',{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}).format(new Date(m.date));
      const score=m.hs==null||m.as==null?time:`${m.hs} – ${m.as}`;
      const status=m.status==='live'?'En juego':m.status==='finished'?'Finalizado':m.status==='scheduled'?'Programado':m.status;
      const link=m.url&&m.url.startsWith('https://www.flashscore.com/')?`<a href="${esc(m.url)}" target="_blank" rel="noopener" aria-label="Ver partido en Flashscore">↗</a>`:'';
      return `<div class="agenda-row"><span class="agenda-status">${esc(status)}</span><span class="agenda-home">${club(m.home)}</span><span class="agenda-score">${esc(score)}</span><span class="agenda-away">${club(m.away)}</span>${link}</div>`;
    }).join('')}</section>`).join('');
  }
  async function loadAgenda(){
    if(location.protocol==='file:'){$('agenda-note').textContent='La agenda requiere la versión publicada.';return;}
    try{
      const res=await fetch('./agenda.json',{cache:'no-cache',signal:AbortSignal.timeout(15000)});const next=await res.json();
      if(!res.ok||!next?.days)throw Error();agenda=next;
      const dates=Object.keys(agenda.days).sort().reverse();
      $('agenda-date').innerHTML=dates.map(d=>`<option value="${esc(d)}">${fmtDate(d)}${d===agenda.today?' · Hoy':''}</option>`).join('');
      $('agenda-date').value=agenda.today;renderAgenda();
    }catch{$('agenda-note').textContent='Agenda temporalmente no disponible.';}
  }
  async function loadCatalog(){
    if(location.protocol==='file:')return;
    try{
      const res=await fetch('./peru.json',{cache:'no-cache',signal:AbortSignal.timeout(15000)});const c=await res.json();
      if(!res.ok||!c?.standings?.overall?.length)return;
      catalogs.push(c);selectors();
      const u=c.standings.overall.find(r=>/universitario/i.test(r.team.name));if(u)suggestions.set(fold('Universitario de Deportes'),u.team);
    }catch{}
  }
  $('agenda-date').addEventListener('change',renderAgenda);$('agenda-search').addEventListener('input',renderAgenda);
  selectors();render();if(location.protocol!=='file:')connect().then(loadCatalog);loadAgenda();
})();
