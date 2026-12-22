{
const $=i=>document.getElementById(i),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// número = "Custom Label" do PokerStars
const CORES=[
 {n:7,nome:'REG',cor:'Vermelho',c:'#d9202b',t:'#fff',d:'Joga certinho, erra pouco',f:['só aposta forte com valor','respeita posição','3-bet só com mão forte','blefa pouco no river']},
 {n:5,nome:'BOM',cor:'Azul',c:'#1d5fe0',t:'#fff',d:'Mistura valor e blefe',f:['mistura valor e blefe','rouba bem os blinds','defende bem o BB','muda o jogo conforme o adversário']},
 {n:8,nome:'AGRESSIVO',cor:'Laranja',c:'#f07a1a',t:'#1d0d00',d:'Aumenta e aposta muito',f:['dá muito 3-bet','c-bet em quase todo flop','aposta flop, turn e river','rouba muito do BTN e CO']},
 {n:6,nome:'QUALQUER MÃO',cor:'Rosa',c:'#f06ab4',t:'#2b0419',d:'Entra em quase todo pote',f:['entra com qualquer mão','joga lixo do mesmo naipe','joga qualquer ás','não respeita posição']},
 {n:1,nome:'TIGHT',cor:'Amarelo',c:'#f2cf2c',t:'#231c00',d:'Joga pouco; quando entra, tem',f:['joga poucas mãos','raise de UTG é mão forte','3-bet só com mão forte','folda muito os blinds']},
 {n:2,nome:'PAGADOR',cor:'Verde',c:'#62bd1f',t:'#0b1f00',d:'Paga tudo, quase não aumenta',f:['paga até o river com qualquer par','não folda projeto','paga 3-bet com mão fraca','quase nunca aumenta']},
 {n:3,nome:'RUIM',cor:'Verde-água',c:'#55d3a0',t:'#00251a',d:'Erra o básico',f:['dá limp e paga raise','tamanho de aposta sem sentido','all-in sem necessidade','não respeita posição']},
 {n:4,nome:'NÃO PAGA',cor:'Azul-claro',c:'#46bfe8',t:'#00222e',d:'Desiste fácil da aposta',f:['folda para c-bet','folda para 3-bet','desiste no turn','folda muito os blinds']}];
const GRUPOS=[
 ['Antes do flop',['joga poucas mãos','entra com qualquer mão','dá limp e paga raise','dá limp e folda para raise','limp com mão forte (armadilha)','raise de UTG é mão forte','rouba muito do BTN e CO','rouba bem os blinds','joga qualquer ás','joga lixo do mesmo naipe','raise maior quando tem mão forte','respeita posição','não respeita posição']],
 ['Contra raise e 3-bet',['dá muito 3-bet','3-bet só com mão forte','3-bet light (com blefe)','paga 3-bet com mão fraca','folda para 3-bet','4-bet só com AA e KK','squeeze com frequência','defende bem o BB','defende demais o BB','folda muito os blinds']],
 ['No flop',['c-bet em quase todo flop','c-bet só quando acerta','folda para c-bet','paga c-bet com qualquer coisa','dá check-raise com valor','dá check-raise blefando','slow play com mão forte','sai apostando no agressor (donk bet)','aumenta com projeto']],
 ['Turn e river',['aposta flop, turn e river','desiste no turn','aposta de novo no turn só com valor','atrasa a c-bet para o turn','blefa muito no river','blefa pouco no river','só aposta forte com valor','paga até o river com qualquer par','paga river só com mão forte','aposta pequena no river é valor','overbet é mão muito forte','overbet blefando']],
 ['Jeito de jogar',['mistura valor e blefe','quase nunca aumenta','não folda projeto','não folda top pair','tamanho de aposta sem sentido','muda o jogo conforme o adversário','joga pior depois de perder (tilt)','demora quando tem mão forte','joga muitas mesas']],
 ['All-in e fase do torneio',['all-in largo com stack curto','all-in só com mão forte','all-in sem necessidade','paga all-in largo','paga all-in só com mão forte','joga apertado na bolha','pressiona na bolha','caça bounty com mão fraca','não liga para o bounty','arrisca muito no começo e reentra']]];
// final: fica só neste navegador
const p2=n=>String(n).padStart(2,'0');
let fin={on:false,d:'',h:'',t:'',L:[],s:null};
try{const f=JSON.parse(localStorage.getItem('ft_final')||'null');if(f&&Array.isArray(f.L))fin={on:!!f.on,d:String(f.d||''),h:String(f.h||''),t:String(f.t||''),L:f.L.filter(x=>x&&typeof x.n==='string').slice(0,10).map(x=>({n:x.n,ok:!!x.ok})),s:null};}catch(e){}
const gFin=()=>{try{localStorage.setItem('ft_final',JSON.stringify({...fin,s:null}));}catch(e){}};
function tFin(){if(!fin.on)return '';const d=fin.d?fin.d.split('-').reverse().join('/'):'';return 'Final comigo'+(d?' em '+d:'')+(fin.h?' às '+fin.h:'')+(fin.t.trim()?' ('+fin.t.trim()+')':'');}
function final(){
  $('fLiga').innerHTML=[[1,'Sim, fez a final'],[0,'Não']].map(([v,t])=>`<button type="button" data-v="${v}" aria-pressed="${fin.on===!!v}">${t}</button>`).join('');
  $('fBox').hidden=!fin.on;for(const [e,k] of [['fD','d'],['fH','h'],['fT','t']])if(document.activeElement!==$(e))$(e).value=fin[k];
  $('fL').innerHTML=fin.L.map((x,i)=>`<button type="button" data-i="${i}" class="${x.ok?'ok':''}" aria-pressed="${fin.s===i}">${esc(x.n)}</button>`).join('');
  const f=fin.L.filter(x=>!x.ok).length;$('fS').textContent=!fin.L.length?'Coloque os nicks para não esquecer de marcar ninguém. Eles ficam só neste navegador.':fin.s!=null?`Fazendo a nota de ${fin.L[fin.s].n}.`:f?`Toque em um nick para fazer a nota dele. ${f===1?'Falta 1':'Faltam '+f}.`:'Todos da final já têm nota.';
  $('fAc').hidden=!fin.L.length;$('fTira').hidden=fin.s==null;
}
let cor=null,sel=[],meu=[],editado=false;
try{const m=JSON.parse(localStorage.getItem('ft_frases')||'[]');if(Array.isArray(m))meu=m.filter(x=>typeof x==='string').slice(0,60);}catch(e){}
const chip=f=>`<button type="button" data-f="${esc(f)}" aria-pressed="${sel.includes(f)}">${esc(f)}</button>`;
function texto(){const c=$('cartas').value.trim(),a=$('fezCom').value.trim(),p=[];if(cor)p.push(cor.nome.charAt(0)+cor.nome.slice(1).toLowerCase());
  let t=p.join('');if(sel.length)t+=(t?': ':'')+sel.join(', ');if(c)t+=(t?'. ':'')+'Mostrou '+c+(a?', '+a:'');else if(a)t+=(t?'. ':'')+a.charAt(0).toUpperCase()+a.slice(1);const z=tFin();if(z)t+=(t?'. ':'')+z;return t?t.charAt(0).toUpperCase()+t.slice(1)+'.':'';}
function marca(){
  $('cor').innerHTML=CORES.map((c,i)=>`<button type="button" data-i="${i}" aria-pressed="${cor===c}" style="--c:${c.c};--t:${c.t}"><b>${c.nome}</b>${c.d}</button>`).join('');
  $('comb').hidden=!cor;if(cor)$('combC').innerHTML=cor.f.map(chip).join('');
  $('grupos').innerHTML=GRUPOS.map(([n,F])=>`<section><h2>${n}</h2><div class="ch">${F.map(chip).join('')}</div></section>`).join('');
  $('minhas').innerHTML=meu.map((f,i)=>chip(f)+(sel.includes(f)?'':`<button type="button" class="x" data-x="${i}" aria-label="Apagar a frase ${esc(f)}">Apagar</button>`)).join('');
  $('mCor').style.background=cor?cor.c:'';$('mTxt').textContent=cor?`Marque ${cor.cor.toLowerCase()} (Custom Label ${cor.n})`:'Escolha a cor do jogador';
}
function atualiza(){$('mNick').textContent=fin.on&&fin.s!=null?fin.L[fin.s].n:'';if(!editado)$('txt').value=texto();$('copia').disabled=!$('txt').value.trim();}
function foco(e){const b=e.target.closest('button');return b;}
$('cor').onclick=e=>{const b=foco(e);if(!b)return;const i=b.dataset.i;cor=cor===CORES[i]?null:CORES[i];editado=false;marca();atualiza();$('cor').querySelector(`[data-i="${i}"]`).focus({preventScroll:true});};
document.addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;const f=b.dataset.f,pai=b.closest('.ch').id;sel=sel.includes(f)?sel.filter(x=>x!==f):[...sel,f];editado=false;marca();atualiza();
  const n=[...document.querySelectorAll('[data-f]')].find(x=>x.dataset.f===f&&x.closest('.ch').id===pai);n?.focus({preventScroll:true});});
$('cartas').oninput=$('fezCom').oninput=()=>{editado=false;atualiza();};
$('txt').oninput=()=>{editado=true;$('copia').disabled=!$('txt').value.trim();};
async function copiar(t,el){try{await navigator.clipboard.writeText(t);return true;}catch(e){}
  const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy');}catch(e){}a.remove();el?.focus();return ok;}
$('copia').onclick=async()=>{const ok=await copiar($('txt').value.trim(),$('copia'));$('msg').textContent=ok?'Copiado. No PokerStars, clique na nota e use Ctrl + V.':'O navegador não deixou copiar. Selecione o texto e use Ctrl + C.';if(ok&&fin.on&&fin.s!=null){fin.L[fin.s].ok=true;gFin();final();}if(ok){$('copia').textContent='Nota copiada';setTimeout(()=>$('copia').textContent='Copiar nota',2000);}};
const zera=()=>{cor=null;sel=[];editado=false;$('cartas').value=$('fezCom').value='';$('msg').textContent='';marca();atualiza();};
$('limpa').onclick=()=>{const n=fin.on?fin.L.findIndex((x,i)=>!x.ok&&i!==fin.s):-1;fin.s=n<0?null:n;zera();final();scrollTo(0,0);};
const guarda=()=>{try{localStorage.setItem('ft_frases',JSON.stringify(meu));return true;}catch(e){$('mMsg').textContent='Este navegador não deixou guardar. A frase vale só até fechar a página.';return false;}};
$('fAdd').onsubmit=e=>{e.preventDefault();const f=$('nova').value.trim();if(!f)return;if(!meu.includes(f)&&!GRUPOS.some(([,F])=>F.includes(f))){meu.push(f);guarda();}if(!sel.includes(f))sel.push(f);$('nova').value='';editado=false;marca();atualiza();};
$('minhas').addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(b){meu.splice(+b.dataset.x,1);guarda();marca();}});
$('nomes').innerHTML=[...CORES].sort((a,b)=>a.n-b.n).map(c=>`<button type="button" data-n="${c.nome}" style="border-color:${c.c}">${c.n}. ${c.cor}: <strong>${c.nome}</strong></button>`).join('');
$('nomes').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const h=b.innerHTML,ok=await copiar(b.dataset.n,b);b.textContent=ok?'Copiado: '+b.dataset.n:'Não deixou copiar';setTimeout(()=>b.innerHTML=h,1500);};
$('fLiga').onclick=e=>{const b=e.target.closest('button');if(!b)return;fin.on=b.dataset.v==='1';if(fin.on&&!fin.d&&!fin.h){const d=new Date();fin.d=d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());fin.h=p2(d.getHours())+':'+p2(d.getMinutes());}editado=false;gFin();final();atualiza();};
for(const [e,k] of [['fD','d'],['fH','h'],['fT','t']])$(e).oninput=ev=>{fin[k]=ev.target.value;editado=false;gFin();atualiza();};
$('fNomes').onsubmit=e=>{e.preventDefault();const n=$('fN').value.trim();if(!n)return;if(fin.L.some(x=>x.n.toLowerCase()===n.toLowerCase())){$('fS').textContent=n+' já está na lista.';return;}if(fin.L.length>=10){$('fS').textContent='Cabem até 10 nicks. Limpe a final para começar outra.';return;}fin.L.push({n,ok:false});$('fN').value='';gFin();final();atualiza();};
$('fL').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i;if(fin.s!==i){fin.s=i;zera();}else fin.s=null;final();atualiza();};
$('fTira').onclick=()=>{fin.L.splice(fin.s,1);fin.s=null;gFin();final();atualiza();};
$('fNova').onclick=()=>{const b=$('fNova');if(b.textContent==='Limpar a final'){b.textContent='Limpar mesmo?';setTimeout(()=>b.textContent='Limpar a final',4000);return;}b.textContent='Limpar a final';fin={on:false,d:'',h:'',t:'',L:[],s:null};editado=false;gFin();final();atualiza();};
marca();final();atualiza();
}
