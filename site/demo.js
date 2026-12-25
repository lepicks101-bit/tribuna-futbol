// Datos sintéticos reproducibles para la vista de demostración.
window.TribunaDemo = function () {
  const names = ['Real Madrid','Barcelona','Atlético de Madrid','Athletic Club','Villarreal','Real Sociedad','Betis','Sevilla','Celta','Valencia','Osasuna','Getafe'];
  const colors = ['#8c73a3','#a23d59','#a5433a','#a44b48','#8a7424','#376fa0','#327c55','#a14242','#397fa3','#ad612d','#97443e','#3e6596'];
  const teams = names.map((name,i)=>({id:'demo'+i,name,short:['RMA','BAR','ATM','ATH','VIL','RSO','BET','SEV','CEL','VAL','OSA','GET'][i],color:colors[i]}));
  const matches=[];
  let seed=321;
  function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  for(let season=0;season<3;season++){
    let order=[...teams];
    for(let round=0;round<22;round++){
      const index=round%11;
      if(index===0) order=[...teams];
      for(let j=0;j<6;j++){
        let a=order[j],b=order[11-j];
        if((j===0 && index%2===1)||round>=11) [a,b]=[b,a];
        if(season===2 && round>=14) continue;
        const strength=t=>Math.max(0,1.05-teams.indexOf(t)*.055);
        const goals=(v)=>Math.min(5,Math.floor(-Math.log(1-random())*v));
        const date=new Date(Date.UTC(2023+season,8,2+round*7,17+j));
        matches.push({id:'d'+season+'-'+round+'-'+j,date:date.toISOString(),season:['2023/24','2024/25','2025/26'][season],home:a,away:b,hs:goals(.65+strength(a)*.65),as:goals(.5+strength(b)*.55)});
      }
      order=[order[0],order[11],...order.slice(1,11)];
    }
  }
  const current=matches.filter(m=>m.season==='2025/26');
  function table(type){
    return teams.map(team=>{
      const games=current.filter(m=>type==='home'?m.home.id===team.id:type==='away'?m.away.id===team.id:m.home.id===team.id||m.away.id===team.id);
      let w=0,d=0,l=0,gf=0,ga=0;
      for(const m of games){const h=m.home.id===team.id;const f=h?m.hs:m.as,a=h?m.as:m.hs;gf+=f;ga+=a;if(f>a)w++;else if(f===a)d++;else l++;}
      return {team,played:games.length,w,d,l,gf,ga,points:w*3+d};
    }).sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.team.name.localeCompare(b.team.name)).map((r,i)=>({...r,position:i+1}));
  }
  return {league:'LaLiga',season:'2025/26',source:'demo',updated:'2026-01-01T12:00:00Z',standings:{overall:table('overall'),home:table('home'),away:table('away')},matches:current,history:matches};
};
