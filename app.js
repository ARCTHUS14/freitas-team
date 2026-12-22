{
const $=i=>document.getElementById(i);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=t=>{t=String(t).trim().replace(/\s|US\$|\$/g,'');if(!t)return 0;if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');return /^\d+(\.\d+)?$/.test(t)?+t:NaN;};
const c2=v=>Math.round(v*100)/100;
const usd=v=>(v<0?'−':'')+'US$ '+Math.abs(v).toLocaleString('pt-BR',{minimumFractionDigits:Number.isInteger(c2(v))?0:2,maximumFractionDigits:2});
const sinal=v=>(v>0?'+':'')+usd(v),cor=v=>v>0?'pos':v<0?'neg':'';
const p1=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:1});
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const dt=s=>{const [a,m,d]=String(s).split('-').map(Number);return new Date(a,m-1,d);};
const urlFoto=f=>window.FT?esc(FT.foto(f)):'/_blob/'+encodeURIComponent(f);
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const chips=(el,itens,val,fn)=>{el.innerHTML=itens.map(([v,t,off])=>`<button type="button" data-v="${esc(v)}" aria-pressed="${String(v)===String(val)}"${off?' disabled':''}>${esc(t)}</button>`).join('');el.onclick=e=>{const b=e.target.closest('button');if(b)fn(b.dataset.v);};};
const cartaHTML=(c,extra='')=>`<span class="crt n${c&3} ${extra}">${cartaIn(c)}</span>`;
const cartaIn=c=>{const r=RK[12-(c>>2)];return (r==='T'?'10':r)+`<i>${NAIPE[c&3]}</i>`;};
const lerCartas=t=>[...t.matchAll(/(.)(.)/g)].map(m=>(12-RK.indexOf(m[1]))*4+'shdc'.indexOf(m[2]));

// ================= DADOS =================
const D={conf:{b0:200},jogadores:[{id:'p1',nome:'Gabriel Ruaro',cor:0,ts:1},{id:'p2',nome:'Rodney de Freitas',cor:1,ts:2}],jogos:[],plano:[],maos:[],dias:[],movs:[],premios:[],ranges:{},treino:{p1:{},p2:{}}};
let db=null,assets=null,pronto=false,modo='abrindo';
const LS='nareta1';
const avisa=t=>{$('aviso').hidden=!t;$('avisoT').textContent=t||'';};
const local=()=>{try{localStorage.setItem(LS,JSON.stringify(D));return true;}catch(e){return false;}};
async function grava(col,id,v){ // v null = apagar
  if(!pronto)throw new Error('Os dados ainda estão abrindo. Tente de novo em alguns segundos.');
  if(modo==='conta'){try{const r=db.doc(col+'/'+id);if(v)await r.set(v);else await r.delete();}
    catch(e){throw new Error('Não consegui salvar. Confira se você tem acesso de edição e tente de novo.');}}
  aplica(col,id,v);if(modo!=='conta'&&!local())throw new Error('Este navegador não deixou salvar.');
  desenha();
}
function aplica(col,id,v){
  if(col==='conf'){if(v)D.conf=v;}else if(col==='ranges'){if(v)D.ranges[id]=v.m;else delete D.ranges[id];}
  else if(col==='treino')D.treino[id]={...(v?.s||{})};
  else{D[col]=D[col].filter(x=>x.id!==id);if(v)D[col].push({...v,id});}
}
function usaLocal(msg){if(pronto)return;modo='local';pronto=true;try{const s=JSON.parse(localStorage.getItem(LS)||'null');if(s)Object.assign(D,s);}catch(e){}avisa(msg);desenha();}
async function conecta(){
  if(!window.claude?.use)return usaLocal('Sem conexão com a sua conta: os dados ficam só neste aparelho.');
  const t=setTimeout(()=>{if(!pronto)avisa('Abrindo a banca… está demorando mais que o normal.');},10000);
  let u;try{[db,assets]=await Promise.all([claude.use('db'),claude.use('assets').catch(()=>null)]);}catch(e){}
  if(!db){clearTimeout(t);return usaLocal('Entre na sua conta Claude para salvar a banca. Por enquanto, os dados ficam só neste aparelho.');}
  const falta=new Set(['conf','jogos','plano','maos','jogadores','dias','movs','premios','ranges','treino']);
  for(const col of [...falta])db.collection(col).onSnapshot(s=>{
    if(['dias','movs','premios','jogadores','jogos','plano','maos'].includes(col))D[col]=s.docs.map(d=>({...d.data(),id:d.id}));
    else{if(col==='ranges')D.ranges={};for(const d of s.docs){if(col==='treino'&&tSujo&&d.id===T.q)continue;aplica(col,d.id,d.data());}}
    if(!s.metadata.fromCache)falta.delete(col);
    if(!falta.size&&!pronto){clearTimeout(t);pronto=true;modo='conta';avisa('');buscaEu();}
    desenha();
  },()=>{clearTimeout(t);avisa('Não consegui abrir os dados salvos. Recarregue a página para tentar de novo.');});
}

// ================= MESA =================
const NOMES={9:['UTG','UTG+1','UTG+2','LJ','HJ','CO','BTN','SB','BB'],8:['UTG','UTG+1','LJ','HJ','CO','BTN','SB','BB'],6:['LJ','HJ','CO','BTN','SB','BB'],3:['BTN','SB','BB'],2:['SB','BB']};
const PASTAS=[7,10,12,15,20,25,40,100];
const M={tam:8,stack:40,ac:{4:'abriu',7:'pagou'},est:{},sel:4,eu:7,eus:[null,null],mesa:[null,null,null,null,null],filtro:null,edita:false};
M.eus=lerCartas('KsKh');
const ACOES={abriu:['Abriu raise','sr','abriu raise'],pagou:['Pagou o raise','sp','pagou'],tres:['Deu 3-bet','s3','deu 3-bet'],allin:['Foi all-in','sa','foi all-in'],pagaai:['Pagou o all-in','sp','pagou o all-in'],limp:['Só pagou o blind (limp)','sp','deu limp']};
const CURTO={abriu:'raise',pagou:'pagou',tres:'3-bet',allin:'all-in',pagaai:'pagou',limp:'limp'};
const nomes=()=>NOMES[M.tam],atras=i=>M.tam-1-i;
const achar=a=>{for(let i=0;i<M.tam;i++)if(M.ac[i]===a)return i;return -1;};
const conhecidas=()=>[...M.eus,...M.mesa].filter(c=>c!=null);
const chave=(i,a)=>{const r=a==='pagou'||a==='tres'?achar('abriu'):a==='pagaai'?achar('allin'):-1;return ['v',atras(i),a,a==='allin'||a==='pagaai'||a==='abriu'?M.stack:'x',r<0?'x':atras(r)].join('_');};
function podeAcao(i,a){
  if(a==='abriu')return atras(i)>0&&M.stack>=15;if(a==='allin')return atras(i)>0&&M.stack<=20;
  if(a==='pagou'||a==='tres')return i>0&&M.stack>=15;if(a==='pagaai')return i>0&&M.stack<=20;
  return atras(i)>0;
}
// range da cadeira: {jogo, acao, outros} — outros = as mãos que ele jogaria de outro jeito
function rangeDe(i,a=M.ac[i]){
  if(!a)a=podrao(i);
  let S,outros=null,co;const b=atras(i);
  if(a==='abriu')S=abrir(b,M.stack);
  else if(a==='limp')S=ler(LIMP);
  else if(a==='allin')S=nash(M.stack,b,0);
  else if(a==='pagaai'){let r=achar('allin');if(r<0||r>=i)r=i-1;S=nash(M.stack,atras(r),b+1);}
  else{let r=achar('abriu');if(r<0||r>=i)r=i-1;const d=defender(b,atras(r));S=a==='tres'?d.tres:d.paga;outros=a==='tres'?d.paga:d.tres;}
  S=estilo(S,M.est[i]||'padrao',outros);
  const ed=D.ranges[chave(i,a)];if(ed)S=new Set(ed.map(m=>IDX[m]).filter(x=>x!=null));
  if(outros)outros=new Set([...outros].filter(x=>!S.has(x)));
  return {a,S,outros,ed:!!ed};
}
function podrao(i){const ord=M.stack<15?['allin','pagaai']:['abriu','pagou'];
  const r=achar(M.stack<15?'allin':'abriu');return r>=0&&r<i||!atras(i)?ord[1]:ord[0];}
function poe(i,a){
  if(!a){delete M.ac[i];return;}
  if(a==='abriu'||a==='allin'){for(const k in M.ac)if(['abriu','allin'].includes(M.ac[k])||(+k<i&&M.ac[k]!=='limp')||(a==='abriu'?M.ac[k]==='pagaai':['pagou','tres'].includes(M.ac[k])))delete M.ac[k];}
  if(a==='pagou'||a==='tres'||a==='pagaai'){const base=a==='pagaai'?'allin':'abriu';let r=achar(base);if(r<0||r>=i){r=Math.max(0,Math.min(i-1,M.tam-4));poe(r,base);}}
  if(a==='limp'){const r=achar('abriu')<0?achar('allin'):achar('abriu');if(r>=0&&r<i)delete M.ac[r];}
  M.ac[i]=a;
}
function limpaInvalidas(){for(const k in M.ac)if(+k>=M.tam||!podeAcao(+k,M.ac[k]))delete M.ac[k];
  for(const k in M.ac){const b={pagou:'abriu',tres:'abriu',pagaai:'allin'}[M.ac[k]];if(b&&!(achar(b)>=0&&achar(b)<+k))delete M.ac[k];}}
function troca(tam,stack){
  const nsel=nomes()[M.sel],neu=M.eu==null?null:nomes()[M.eu],ac={},est={};
  for(const k in M.ac){const j=NOMES[tam].indexOf(nomes()[k]);if(j>=0)ac[j]=M.ac[k];}
  for(const k in M.est){const j=NOMES[tam].indexOf(nomes()[k]);if(j>=0)est[j]=M.est[k];}
  M.tam=tam;M.stack=stack;M.ac=ac;M.est=est;M.sel=Math.max(0,nomes().indexOf(nsel));M.eu=neu==null?null:nomes().indexOf(neu);if(M.eu<0)M.eu=null;
  if(stack<15)for(const k in ac)ac[k]=ac[k]==='abriu'?'allin':ac[k]==='pagou'||ac[k]==='tres'?'pagaai':ac[k];
  if(stack>20)for(const k in ac)ac[k]=ac[k]==='allin'?'abriu':ac[k]==='pagaai'?'pagou':ac[k];
  limpaInvalidas();M.filtro=null;M.edita=false;mesa();
}
function gradeHTML(S,cls,outros,eu,mortas,fil){
  return MAOS.map((m,i)=>{let c='',vivo=1;if(S.has(i))c='g '+cls;else if(outros&&outros.S.has(i))c='g f '+outros.c;
    if(c&&mortas&&mortas.length){const v=COMBOS[i].filter(x=>!mortas.includes(x[0])&&!mortas.includes(x[1])).length;vivo=v/COMBOS[i].length;if(!v)c='z';}
    if(fil&&S.has(i)){vivo=fil[i]||0;if(!vivo)c='z';}
    const st=c&&vivo<1&&vivo>0&&eu!==i?` style="opacity:${(.35+.65*vivo).toFixed(2)}"`:'';
    return `<button type="button" data-i="${i}" class="${c}${eu===i?' eu':''}"${st} aria-label="${m}">${m}</button>`;}).join('');
}
const CLS={abriu:'cr',tres:'cr',pagou:'cp',pagaai:'cp',limp:'cp',allin:'ca'};
let relEq=0;
function mesa(){
  chips($('mTam'),[[2,'2'],[3,'3'],[6,'6'],[8,'8'],[9,'9']],M.tam,v=>troca(+v,M.stack));
  chips($('mStack'),PASTAS.map(v=>[v,v]),M.stack,v=>troca(M.tam,+v));
  const n=M.tam,nm=nomes(),btn=n===2?0:n-3,sm=innerWidth<=560;
  let h='<div class="aro"><div class="feltro"></div></div><div class="meio"><div class="lin">'+M.eus.map((c,k)=>slot(c,k)).join('')+'</div><div class="lin">'+M.mesa.map((c,k)=>slot(c,k+2)).join('')+'</div><div class="eq" id="eq"></div></div>';
  for(let i=0;i<n;i++){const t=(90+(i-btn)*360/n)*Math.PI/180,x=50+Math.cos(t)*(sm?43:44),y=50+Math.sin(t)*(sm?43:42),a=M.ac[i];
    h+=`<button type="button" class="seat${a?' jogou':''}${i===M.sel?' sel':''}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%" data-s="${i}" aria-pressed="${i===M.sel}" aria-label="${nm[i]}${a?', '+ACOES[a][2]:''}"><b${nm[i].length>4?' class="lg"':''}>${nm[i]}</b><span class="${a?ACOES[a][1]:''}">${i===M.eu?'você':a?CURTO[a]:'fold'}</span>${i===btn?'<em aria-hidden="true">D</em>':''}</button>`;}
  $('table').innerHTML=h;
  // controles da cadeira
  const i=M.sel,a=M.ac[i],R=rangeDe(i);
  $('mQuem').textContent='O que o '+nm[i]+' fez?';
  chips($('mAcao'),[['','Foldou'],...Object.keys(ACOES).filter(k=>podeAcao(i,k)).map(k=>[k,ACOES[k][0]])],a||'',v=>{poe(i,v);M.filtro=null;M.edita=false;mesa();});
  const base={pagou:'abriu',tres:'abriu',pagaai:'allin'}[R.a];$('mContraB').hidden=!base||!a;
  if(base){$('mContraT').textContent=base==='abriu'?'Contra o raise de':'Contra o all-in de';chips($('mContra'),nm.slice(0,i).map((x,k)=>[k,x]),achar(base),v=>{const g=a;poe(+v,base);M.ac[i]=g;limpaInvalidas();mesa();});}
  chips($('mEstilo'),[['tight','Tight'],['padrao','Padrão'],['loose','Solto']],M.est[i]||'padrao',v=>{M.est[i]=v;mesa();});
  $('mEu').textContent=M.eu===i?'Esta cadeira é a sua':'Esta é a minha cadeira';$('mEu').setAttribute('aria-pressed',M.eu===i);
  painel(R);
  clearTimeout(relEq);relEq=setTimeout(calcEq,60);
}
const slot=(c,k)=>c==null?`<button type="button" class="crt v" data-c="${k}" aria-label="Escolher ${k<2?'sua carta':'carta do board'}">+</button>`:`<button type="button" class="crt n${c&3}" data-c="${k}" aria-label="Trocar ${RK[12-(c>>2)]} de ${['espadas','copas','ouros','paus'][c&3]}">${cartaIn(c)}</button>`;
function calcEq(){
  const el=$('eq');if(!el)return;const eu=M.eus.filter(c=>c!=null),bd=M.mesa.filter(c=>c!=null);
  if(eu.length<2){el.textContent='Coloque suas cartas';return;}
  if(bd.length===1||bd.length===2){el.textContent='Complete o flop';return;}
  const vs=Object.keys(M.ac).map(Number).filter(i=>i!==M.eu);
  if(!vs.length){el.textContent='Marque quem entrou na mão';return;}
  const e=equidade(eu,bd,vs.map(i=>rangeDe(i).S),vs.length>1?14000:24000);
  if(e==null){el.textContent='Range impossível com estas cartas';return;}
  el.innerHTML='Sua mão vale <b></b> contra '+(vs.length>1?vs.length+' jogadores':esc(nomes()[vs[0]]));el.querySelector('b').textContent=Math.round(e*100)+'%';
}
function painel(R){
  const i=M.sel,souEu=i===M.eu,nm=nomes()[i],mortas=souEu?M.mesa.filter(c=>c!=null):conhecidas(),bd=M.mesa.filter(c=>c!=null);
  const V=vivos(R.S,mortas),tot=vivos(new Set(MAOS.map((_,k)=>k)),mortas).length,eu=M.eus[0]!=null&&M.eus[1]!=null?maoDe(...M.eus):-1;
  const base={pagou:'abriu',tres:'abriu',pagaai:'allin'}[R.a];let r=base?achar(base):-1;if(base&&(r<0||r>=i))r=i-1;
  $('pT').innerHTML=`Range do ${esc(nm)}<small>${M.ac[i]?'Quando ':'Foldou. Se jogasse: '}${ACOES[R.a][2]}${r>=0?(R.a==='pagaai'?' do ':' contra o ')+esc(nomes()[r]):''}, ${M.stack} bb${R.ed?' · ajustado por vocês':''}</small>`;
  $('pP').textContent=p1(pct(R.S))+'%';$('pC').textContent=V.length+' combinações';
  let fil=null;
  if(M.filtro){fil={};if(M.filtro.S)for(const x of M.filtro.S)fil[x]=1;else if(bd.length>=3){for(const c of V){if(tipoDe(c,bd)===M.filtro.t){const k=maoDe(...c);fil[k]=(fil[k]||0)+1/COMBOS[k].length;}}}}
  $('gradeR').innerHTML=gradeHTML(R.S,CLS[R.a],R.outros&&{S:R.outros,c:R.a==='tres'?'cp':'cr'},eu,mortas,fil);
  const L=[[CLS[R.a],{abriu:'Abre raise',tres:'Dá 3-bet',pagou:'Paga',pagaai:'Paga o all-in',limp:'Dá limp',allin:'Vai all-in'}[R.a]]];if(R.outros)L.push([R.a==='tres'?'cp':'cr',R.a==='tres'?'Só pagaria':'Daria 3-bet']);
  $('leg').innerHTML=L.map(([c,t],k)=>`<span><i style="background:var(--${c==='cr'?'sobe':c==='cp'?'paga':'ficha'});opacity:${k?.4:1}"></i>${t}</span>`).join('')+(eu>=0?'<span><i style="box-shadow:inset 0 0 0 2px #fff"></i>Sua mão</span>':'');
  $('edita').textContent=M.edita?'Terminar ajuste':'Ajustar este range';$('edita').setAttribute('aria-pressed',M.edita);$('volta').hidden=!R.ed;
  $('pNota').textContent=M.edita?'Toque nas mãos para colocar ou tirar do range.':R.a==='allin'||R.a==='pagaai'?'Equilíbrio de Nash calculado em fichas, sem ICM: perto da bolha e na mesa final, pague mais apertado.'+(M.stack===20?'':''):R.a==='limp'?'Limp típico de jogador recreativo, não é GTO.':'Referência aproximada para torneio com ante, montada à mão. Não saiu de um solver.'+(R.a!=='abriu'&&M.stack<30?' A defesa foi pensada para 40 bb; com stack curto, boa parte do 3-bet vira all-in.':'');
  const G=grupos(R.S);
  $('gru').innerHTML=G.map((g,k)=>`<button type="button" data-g="${k}" aria-pressed="${M.filtro?.g===k}"><b>${g.nome}</b><span>${g.txt||'nenhuma'}</span><span>${V.length?p1(vivos(g.S,mortas).length/V.length*100):0}%</span></button>`).join('');
  $('gru').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=+b.dataset.g;M.filtro=M.filtro?.g===k?null:{g:k,S:G[k].S};painel(rangeDe(M.sel));};
  $('rkT').textContent=souEu?'Chance de o seu range ter':'Chance de ele ter';
  const todas=[];for(let a=0;a<52;a++)if(!mortas.includes(a))todas.push(a);
  $('ranks').innerHTML=[12,11,10,9,8].map(rk=>{const p=V.length?V.filter(c=>c[0]>>2===rk||c[1]>>2===rk).length/V.length*100:0,k=todas.filter(c=>c>>2===rk).length,o=todas.length-k,q=(1-o*(o-1)/(todas.length*(todas.length-1)))*100;
    return `<div class="br"><span>${['Um 10','Valete','Dama','Rei','Ás'][rk-8]}</span><i><i style="width:${p}%"></i><u style="left:${q}%"></u></i><b>${Math.round(p)}%</b></div>`;}).join('');
  $('mbB').hidden=bd.length<3;
  if(bd.length>=3){const n=TIPOS.map(()=>0);for(const c of V)n[tipoDe(c,bd)]++;
    $('made').innerHTML=TIPOS.map((t,k)=>bd.length===5&&(k===6||k===7)?'':`<button type="button" class="br" data-t="${k}" aria-pressed="${M.filtro?.t===k}"><span>${t}</span><i><i style="width:${V.length?n[k]/V.length*100:0}%"></i></i><b>${V.length?Math.round(n[k]/V.length*100):0}%</b></button>`).join('');
    $('made').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=+b.dataset.t;M.filtro=M.filtro?.t===k?null:{t:k};painel(rangeDe(M.sel));};}
}
$('table').onclick=e=>{const s=e.target.closest('.seat'),c=e.target.closest('[data-c]');
  if(s){M.sel=+s.dataset.s;M.filtro=null;M.edita=false;mesa();}else if(c){BA=M;slotAt=+c.dataset.c;baralho();$('dCartas').showModal();}};
$('gradeR').onclick=async e=>{const b=e.target.closest('button');if(!b||!M.edita)return;const R=rangeDe(M.sel),i=+b.dataset.i;R.S.has(i)?R.S.delete(i):R.S.add(i);
  try{await grava('ranges',chave(M.sel,R.a),{m:[...R.S].map(x=>MAOS[x])});}catch(x){avisa(x.message);}};
$('edita').onclick=()=>{M.edita=!M.edita;M.filtro=null;mesa();};
$('volta').onclick=async()=>{try{await grava('ranges',chave(M.sel,rangeDe(M.sel).a),null);}catch(x){avisa(x.message);}};
$('mEu').onclick=()=>{M.eu=M.eu===M.sel?null:M.sel;mesa();};
$('mLimpa').onclick=()=>{M.ac={};M.est={};M.eus=[null,null];M.mesa=[null,null,null,null,null];M.filtro=null;M.edita=false;mesa();};
let slotAt=0,BA=M;const mudouCarta=()=>{if(BA===M)mesa();else{H.fez=H.mesa.filter(c=>c!=null).length===3&&!HR?'':H.fez;HR=null;HS=false;maos();}};
const pega=k=>k<2?BA.eus[k]:BA.mesa[k-2],bota=(k,c)=>{if(k<2)BA.eus[k]=c;else BA.mesa[k-2]=c;};
function baralho(){
  const l=['Sua mão','Sua mão','Flop','Flop','Flop','Turn','River'];
  $('dcT').textContent='Escolha: '+l[slotAt];
  $('dcS').innerHTML=[0,1,2,3,4,5,6].map(k=>slot(pega(k),k).replace('class="','style="'+(k===slotAt?'outline:4px solid var(--ficha);':'')+(k===2||k===5||k===6?'margin-left:7px':'')+'" class="')).join('');
  const us=[...BA.eus,...BA.mesa].filter(c=>c!=null);let h='';for(let s=0;s<4;s++)for(let r=12;r>=0;r--){const c=r*4+s;h+=`<button type="button" class="crt n${s}" data-k="${c}" ${us.includes(c)?'disabled':''} aria-label="${RK[12-r]} de ${['espadas','copas','ouros','paus'][s]}">${cartaIn(c)}</button>`;}
  $('dcD').innerHTML=h;
}
$('dcD').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;bota(slotAt,+b.dataset.k);let k=[0,1,2,3,4,5,6].find(x=>x>slotAt&&pega(x)==null);if(k!=null)slotAt=k;M.filtro=null;baralho();mudouCarta();};
$('dcS').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const k=+b.dataset.c;if(k===slotAt||pega(k)!=null)bota(k,null);slotAt=k;baralho();mudouCarta();};
$('dcL').onclick=()=>{BA.eus=[null,null];BA.mesa=[null,null,null,null,null];slotAt=0;M.filtro=null;baralho();mudouCarta();};

// ================= TREINO =================
const T={m:'abrir',q:'p1',at:null,seq:0};let tSujo=false,tRel=0;
const MODOS=[['abrir','Abrir ou foldar'],['push','All-in ou fold'],['paga','Pagar all-in'],['def','Defender do raise'],['odds','Pot odds']];
const sorteia=a=>a[Math.random()*a.length|0];
// metade das vezes, mão perto da fronteira do range, onde a dúvida é real
function maoTreino(...sets){const J=new Set(sets.flatMap(s=>[...s]));
  const borda=MAOS.map((_,i)=>i).filter(i=>{const a=i/13|0,b=i%13,me=sets.map(s=>s.has(i)).join();return [[1,0],[-1,0],[0,1],[0,-1]].some(([x,y])=>{const p=a+x,q=b+y;return p>=0&&q>=0&&p<13&&q<13&&sets.map(s=>s.has(p*13+q)).join()!==me;});});
  const i=Math.random()<.65&&borda.length?sorteia(borda):Math.random()<.5&&J.size?sorteia([...J]):Math.random()*169|0;return {i,c:sorteia(COMBOS[i])};}
function nova(){
  const nm=NOMES[8],k={feito:null};
  if(T.m==='odds'){
    const pote=sorteia([6,8,10,12,15,20,30]),f=sorteia([[1/3,'um terço do pote'],[.5,'meio pote'],[.75,'três quartos do pote'],[1,'o pote'],[1.5,'uma vez e meia o pote']]),b=c2(pote*f[0]),v=Math.round(b/(pote+2*b)*100);
    const op=new Set([v]);for(const x of [20,25,30,33,38,17,43])if(op.size<4&&[...op].every(y=>Math.abs(y-x)>=4))op.add(x);
    Object.assign(k,{t:'Quanto você precisa ter de chance para pagar?',s:`O pote tem ${p1(pote)} bb e ele aposta ${p1(b)} bb (${f[1]}).`,op:[...op].sort((a,b)=>a-b).map(x=>[x,x+'%']),ok:v,tag:'Aposta: '+f[1],ex:`Você paga ${p1(b)} para disputar ${p1(pote+2*b)} no total: ${p1(b)} ÷ ${p1(pote+2*b)} = ${v}%.`});
  }else if(T.m==='def'){
    const i=sorteia([4,5,6,7,7,7]),r=Math.random()*Math.min(i,7)|0,d=defender(atras8(i),atras8(r)),x=maoTreino(d.tres,d.paga),ok=d.tres.has(x.i)?'3':d.paga.has(x.i)?'p':'f';
    Object.assign(k,{x,t:`${nm[r]} abriu raise. Você está no ${nm[i]}.`,s:'40 bb, mesa de 8, todos os outros foldaram.',op:[['f','Fold'],['p','Pagar'],['3','3-bet']],ok,tag:'Defesa no '+nm[i],S:d.paga,c:'cp',O:{S:d.tres,c:'cr'},gt:`${nm[i]} contra raise do ${nm[r]}`,l:[['paga','Paga'],['sobe','3-bet']],ex:MAOS[x.i]+': '+{3:'vai de 3-bet',p:'paga',f:'é fold'}[ok]+' contra esse range.'});
  }else{
    const abre=T.m==='abrir',paga=T.m==='paga',i=paga?sorteia([5,6,7,7]):Math.random()*7|0,st=sorteia(abre?[25,40,100]:[5,7,8,10,12,15]);
    const r=paga?Math.random()*i|0:0,S=abre?abrir(atras8(i),st):paga?nash(st,atras8(r),atras8(i)+1):nash(st,atras8(i),0),x=maoTreino(S),ok=S.has(x.i)?'s':'f';
    Object.assign(k,{x,t:paga?`${nm[r]} foi all-in de ${st} bb. Você está no ${nm[i]}.`:`Todos foldaram até você no ${nm[i]}.`,s:paga?'Mesa de 8, com ante. Os outros foldaram.':`Você tem ${st} bb, mesa de 8, com ante.`,op:[['f','Fold'],['s',abre?'Raise':paga?'Pagar':'All-in']],ok,tag:(abre?'Abrir no ':paga?'Pagar no ':'All-in no ')+nm[i],S,c:abre?'cr':paga?'cp':'ca',gt:(abre?'Abertura do ':paga?`${nm[r]} all-in, paga no `:'All-in do ')+nm[i]+` com ${st} bb`,l:[[abre?'sobe':paga?'paga':'ficha',abre?'Abre raise':paga?'Paga':'Vai all-in']],
      ex:`${MAOS[x.i]} ${ok==='s'?'entra no':'fica fora do'} range de ${p1(pct(S))}% das mãos.`});
  }
  T.at=k;treino();
}
const atras8=i=>7-i;
function responde(v){
  const k=T.at;if(k.feito!=null)return;k.feito=v;const ok=String(v)===String(k.ok),s=D.treino[T.q]||(D.treino[T.q]={});
  const e={...(s[k.tag]||{n:0,k:0})};e.n++;if(ok)e.k++;s[k.tag]=e;T.seq=ok?T.seq+1:0;tSujo=true;clearTimeout(tRel);tRel=setTimeout(salvaTreino,1500);treino();$('qN').focus({preventScroll:true});
}
async function salvaTreino(){if(!pronto){tRel=setTimeout(salvaTreino,2000);return;}const q=T.q,s=JSON.parse(JSON.stringify(D.treino[q]));try{if(modo==='conta')await db.doc('treino/'+q).set({s});else local();tSujo=false;}catch(e){avisa('O placar do treino não foi salvo. Confira se você tem acesso de edição.');}}
function treino(){
  if(!jog(T.q)&&ativos()[0])T.q=ativos()[0].id;
  chips($('tModo'),MODOS,T.m,v=>{T.m=v;nova();});
  chips($('tQuem'),ativos().map(j=>[j.id,curto(j)]),T.q,async v=>{if(tSujo){clearTimeout(tRel);await salvaTreino();}T.q=v;T.seq=0;treino();});
  const k=T.at,f=k.feito!=null,ok=String(k.feito)===String(k.ok);
  $('qT').textContent=k.t;$('qS').textContent=k.s;$('qC').innerHTML=k.x?k.x.c.map(c=>cartaHTML(c)).join(''):'';$('qC').hidden=!k.x;
  $('qR').innerHTML=k.op.map(([v,t])=>`<button type="button" data-v="${v}" ${f?'disabled':''} class="${f?String(v)===String(k.ok)?'certo':String(v)===String(k.feito)?'errado':'':''}">${t}</button>`).join('');
  $('qF').hidden=$('qN').hidden=!f;if(f)$('qF').textContent=(ok?'Certo. ':'Errado. ')+k.ex;
  $('tG').hidden=!f||!k.S;if(f&&k.S){$('tGT').textContent=k.gt;$('tGr').innerHTML=gradeHTML(k.S,k.c,k.O,k.x.i);$('tGr').querySelectorAll('.f').forEach(b=>b.classList.remove('f'));$('tL').innerHTML=k.l.map(([c,t])=>`<span><i style="background:var(--${c})"></i>${t}</span>`).join('')+'<span><i style="box-shadow:inset 0 0 0 2px #fff"></i>Sua mão</span>';}
  const s=D.treino[T.q]||{},L=Object.entries(s),n=L.reduce((a,[,e])=>a+e.n,0),a=L.reduce((x,[,e])=>x+e.k,0);
  $('tN').innerHTML=`<div><b>${n?Math.round(a/n*100)+'%':'–'}</b>de acerto</div><div><b>${n}</b>${n===1?'mão treinada':'mãos treinadas'}</div><div><b>${T.seq}</b>seguidas certas</div>`;
  const P=L.filter(([,e])=>e.k<e.n).sort((x,y)=>x[1].k/x[1].n-y[1].k/y[1].n).slice(0,6);
  $('tE').innerHTML=P.length?P.map(([t,e])=>`<div class="br"><span>${esc(t)}</span><i><i style="width:${(1-e.k/e.n)*100}%;background:var(--sobe)"></i></i><b>${e.n-e.k} de ${e.n}</b></div>`).join(''):'<p class="mudo">Seus erros por posição aparecem aqui conforme você responde.</p>';
}
$('qR').onclick=e=>{const b=e.target.closest('button');if(b)responde(b.dataset.v);};$('qN').onclick=nova;

// ================= BANCA =================
const CORES=['#b3122d','#8a6220','#1f5fa8','#1b7a55','#6b3fa0','#4a4540'];
const jog=q=>D.jogadores.find(j=>j.id===q),ordJ=()=>[...D.jogadores].sort((a,b)=>(a.ts||0)-(b.ts||0)),ativos=()=>ordJ().filter(j=>!j.off);
const curto=j=>j.ap||j.nome,nomeJ=q=>q?(jog(q)?curto(jog(q)):'Jogador apagado'):'Time';
const corJ=j=>CORES[j.cor]||CORES[0];
const avatar=j=>j.f?`<img class="av" src="${urlFoto(j.f)}" alt="">`:`<span class="av" style="background:${corJ(j)}" aria-hidden="true">${esc(j.nome.split(/\s+/).filter(x=>x.length>2).map(x=>x[0]).slice(0,2).join('').toUpperCase()||j.nome[0])}</span>`;
const TIPO={aporte:['Aporte',1,'Dinheiro que alguém colocou na banca. Não conta como lucro.'],saque:['Saque',-1,'Dinheiro que alguém tirou da banca. Não conta como prejuízo.'],despesa:['Despesa',-1,'Gasto do time, como curso ou programa. Desconta do lucro.'],bonus:['Bônus',1,'Rakeback, bônus ou promoção da sala. Soma no lucro.']};
const CATS={despesa:['Curso ou coach','Programa','Taxa ou câmbio','Equipamento','Viagem','Outra'],bonus:['Rakeback','Bônus da sala','Missão ou promoção','Outro']};
const valM=m=>(TIPO[m.t]||TIPO.aporte)[1]*m.v;
const B={per:'mes',ref:hoje(),regra:100,ft:'tudo',fq:'',busca:''};
const lucro=d=>c2(d.p-d.b);
const bancaAtual=()=>c2(D.conf.b0+D.movs.reduce((a,m)=>a+valM(m),0)+D.dias.reduce((a,d)=>a+lucro(d),0));
const pref=()=>B.per==='mes'?B.ref.slice(0,7):B.per==='ano'?B.ref.slice(0,4):'';
const noPer=d=>d.d.startsWith(pref());
function soma(L){const n=L.reduce((a,d)=>a+d.n,0),b=L.reduce((a,d)=>a+d.b,0),p=L.reduce((a,d)=>a+d.p,0),i=L.reduce((a,d)=>a+d.i,0);return {n,b:c2(b),p:c2(p),i,l:c2(p-b),roi:b?(p-b)/b*100:null,itm:n?i/n*100:null};}
const extra=L=>({desp:c2(L.filter(m=>m.t==='despesa').reduce((a,m)=>a+m.v,0)),bon:c2(L.filter(m=>m.t==='bonus').reduce((a,m)=>a+m.v,0))});
function geral(f){const s=soma(D.dias.filter(f)),x=extra(D.movs.filter(f));return {...s,...x,liq:c2(s.l+x.bon-x.desp)};}
const roi=v=>v==null?'–':(v>0?'+':v<0?'−':'')+p1(Math.abs(v))+'%';
const reais=v=>(v<0?'−':'')+'R$ '+Math.abs(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const mesTxt=(s,o)=>dt(s.slice(0,7)+'-01').toLocaleDateString('pt-BR',o);
const barraMeta=(v,m)=>`<i><i style="width:${Math.max(0,Math.min(100,v/m*100))}%"></i></i>`;
function anda(k){const [y,m]=B.ref.split('-').map(Number),d=B.per==='ano'?new Date(y+k,m-1,1):new Date(y,m-1+k,1);B.ref=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';banca();}
$('bAnt').onclick=()=>anda(-1);$('bProx').onclick=()=>anda(1);
function banca(){
  const t=bancaAtual(),hj=D.dias.filter(d=>d.d===hoje()),q=geral(noPer);
  $('bT').textContent=usd(t);
  $('bS').textContent=(D.conf.cb?`${reais(t*D.conf.cb)} com o dólar a ${reais(D.conf.cb)}. `:'')+`Começou com ${usd(D.conf.b0)}. `+(hj.length?`Hoje: ${sinal(soma(hj).l)}.`:D.dias.length?'Hoje ainda não foi fechado.':'Feche o primeiro dia para começar.');
  chips($('bP'),[['mes','Mês'],['ano','Ano'],['tudo','Tudo']],B.per,v=>{B.per=v;banca();});
  const r=B.per==='mes'?mesTxt(B.ref,{month:'long',year:'numeric'}).replace(' de ',' '):B.per==='ano'?B.ref.slice(0,4):'Desde o início';
  $('bRef').textContent=r[0].toUpperCase()+r.slice(1);$('bAnt').hidden=$('bProx').hidden=B.per==='tudo';$('bProx').disabled=pref()>=hoje().slice(0,pref().length);
  $('bN').innerHTML=`<div class="g${q.liq<0?' ruim':''}"><b>${sinal(q.liq)}</b>lucro líquido</div>`+[[usd(q.b),`em ${q.n} ${q.n===1?'entrada':'entradas'}`],[usd(q.p),`em prêmios (${q.i}× premiado)`],[roi(q.roi),'ROI nos torneios'],[sinal(c2(q.bon-q.desp)),'bônus menos despesas']].map(([b,s])=>`<div><b>${b}</b>${s}</div>`).join('');
  const mt=D.conf.mt;$('bM').hidden=!(mt&&B.per==='mes');if(mt&&B.per==='mes')$('bM').innerHTML=`<p><strong>Meta do mês: ${usd(mt)}</strong><span class="mudo">${q.liq>=mt?'Meta batida':`Faltam ${usd(c2(mt-q.liq))}`}</span></p>${barraMeta(q.liq,mt)}`;
  // seis meses até o mês em vista
  const [y,m]=B.ref.split('-').map(Number),fimM=B.per==='ano'?(String(y)===hoje().slice(0,4)?+hoje().slice(5,7):12):B.per==='tudo'?+hoje().slice(5,7):m,fimA=B.per==='tudo'?+hoje().slice(0,4):y;
  const ms=[5,4,3,2,1,0].map(k=>{const d=new Date(fimA,fimM-1-k,1),c=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return [c,geral(x=>x.d.startsWith(c)).liq];}),mx=Math.max(1,...ms.map(x=>x[1])),mn=Math.min(0,...ms.map(x=>x[1])),am=(mx-mn)*1.32,z=(mx*1.16-0)/am*100;
  $('bC').innerHTML=ms.map(([c,v])=>{const al=Math.max(1.2,Math.abs(v)/am*100);return `<div><span><i style="${v>=0?`bottom:${100-z}%`:`top:${z}%`};height:${al}%;background:var(--${v>0?'ficha':v<0?'perde':'fio'})"></i>${v?`<b style="${v>0?`bottom:${100-z+al+1}%`:`top:${z+al+1}%`}">${v>0?'+':'−'}${Math.abs(v).toLocaleString('pt-BR',{maximumFractionDigits:0})}</b>`:''}</span>${mesTxt(c,{month:'short'}).replace('.','')}</div>`;}).join('');
  $('bJ').innerHTML=ordJ().map(j=>[j,soma(D.dias.filter(d=>d.q===j.id&&noPer(d)))]).filter(([j,s])=>!j.off||s.n).sort((a,b)=>b[1].l-a[1].l).map(([j,s])=>`<div class="lj">${avatar(j)}<div><strong>${esc(curto(j))}</strong><p>${s.n?`${s.n} ${s.n===1?'torneio':'torneios'}, ROI ${roi(s.roi)}`:'Sem torneios no período'}</p></div><b class="${cor(s.l)}">${sinal(s.l)}</b></div>`).join('')||'<p class="mudo">Cadastre um jogador para começar.</p>';
  chips($('bR'),[[50,'50'],[100,'100'],[200,'200']],B.regra,v=>{B.regra=+v;banca();});
  $('bL').textContent=usd(Math.floor(Math.max(0,t)/B.regra*100)/100);$('bLt').textContent=`de entrada máxima, com ${B.regra} entradas na banca`;
  extrato();linha($('gB'),serie(),true);
}
const itens=()=>[...D.dias.map(x=>({...x,k:'dia'})),...D.movs.map(x=>({...x,k:'mov'}))].filter(x=>noPer(x)&&(B.ft==='tudo'||(x.k==='dia'?'dia':x.t)===B.ft)&&(!B.fq||x.q===B.fq)&&(!B.busca||((x.o||'')+' '+(x.c||'')).toLowerCase().includes(B.busca.toLowerCase()))).sort((a,b)=>b.d.localeCompare(a.d)||(b.ts||0)-(a.ts||0));
const valI=x=>x.k==='dia'?lucro(x):valM(x);
const descI=x=>x.k==='dia'?`${x.n} ${x.n===1?'torneio':'torneios'}, ${usd(x.b)} em entradas, ${usd(x.p)} em prêmios${x.m?`, melhor: ${x.m}º`:''}`:nomeJ(x.q)+(x.c?', '+x.c:'');
function extrato(){
  chips($('bFt'),[['tudo','Tudo'],['dia','Jogo'],...Object.keys(TIPO).map(k=>[k,TIPO[k][0]])],B.ft,v=>{B.ft=v;extrato();});
  chips($('bFq'),[['','Todos'],...ordJ().map(j=>[j.id,curto(j)])],B.fq,v=>{B.fq=v;extrato();});
  const L=itens(),ent=c2(L.map(valI).filter(v=>v>0).reduce((a,v)=>a+v,0)),sai=c2(L.map(valI).filter(v=>v<0).reduce((a,v)=>a+v,0));
  $('bD').innerHTML=L.length?`<div class="tot"><span>${L.length} ${L.length===1?'lançamento':'lançamentos'}</span><span class="pos">Entrou ${usd(ent)}</span><span class="neg">Saiu ${usd(Math.abs(sai))}</span><span>Saldo ${sinal(c2(ent+sai))}</span></div>`+L.map(x=>{const d=dt(x.d),v=valI(x);
    return `<button type="button" class="dia" data-id="${esc(x.id)}" data-k="${x.k}"><time>${d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}<small>${d.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','')}</small></time><div><strong>${esc(x.k==='dia'?nomeJ(x.q):(TIPO[x.t]||TIPO.aporte)[0])}</strong>${x.k==='dia'&&x.i>0?`<span class="tagp">${esc(x.i)}× premiado</span>`:''}<p>${esc(descI(x))}${x.o?'. '+esc(x.o):''}</p></div><b class="${cor(v)}">${sinal(v)}</b></button>`;}).join('')
    :`<p class="mudo">${!pronto?'Abrindo…':D.dias.length+D.movs.length?'Nada com esses filtros neste período.':'Nenhum lançamento ainda. No fim da reta, toque em “Fechar o dia” e coloque o resultado de cada um.'}</p>`;
  $('bCsv').disabled=!L.length;
}
$('bBusca').oninput=e=>{B.busca=e.target.value.trim();extrato();};
$('bCsv').onclick=async e=>{const b=e.target,lim=s=>String(s).replace(/[\t\n\r]+/g,' ').replace(/^[=+@-]/,"'$&"),T=[['Data','Tipo','Jogador','Detalhe','Valor (US$)','Observação'],...itens().map(x=>[dt(x.d).toLocaleDateString('pt-BR'),x.k==='dia'?'Jogo':(TIPO[x.t]||TIPO.aporte)[0],lim(nomeJ(x.q)),lim(x.k==='dia'?descI(x):x.c||''),valI(x).toFixed(2).replace('.',','),lim(x.o||'')])].map(l=>l.join('\t')).join('\n');
  try{await navigator.clipboard.writeText(T);b.textContent='Copiado: cole na planilha';}catch(x){b.textContent='O navegador não deixou copiar';}setTimeout(()=>b.textContent='Copiar para planilha',3000);};
$('bD').onclick=e=>{const b=e.target.closest('.dia');if(b)abre(b.dataset.k,b.dataset.id);};
function serie(){const m={};for(const d of D.dias)m[d.d]=(m[d.d]||0)+lucro(d);for(const x of D.movs)m[x.d]=(m[x.d]||0)+valM(x);
  let a=D.conf.b0;const o=[{d:null,v:a}],p=pref();for(const k of Object.keys(m).sort())o.push({d:k,v:a=c2(a+m[k])});
  if(!p)return o;return [{d:null,v:o.filter(x=>!x.d||x.d.slice(0,p.length)<p).pop().v},...o.filter(x=>x.d&&x.d.startsWith(p))];}
function linha(el,P,eixo){
  const W=el.clientWidth,H=el.clientHeight;if(!W)return;el.setAttribute('viewBox',`0 0 ${W} ${H}`);
  if(P.length<2){el.innerHTML=`<line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#7a6448" stroke-width="2" stroke-dasharray="5 7"/>`+(eixo?`<text x="0" y="${H/2-12}" fill="#c3b39d" font-size="14">${usd(P[0].v)} no início</text>`:'');return;}
  const v=P.map(p=>p.v);let lo=Math.min(...v),hi=Math.max(...v);if(hi-lo<1){hi++;lo--;}const L=2,R=eixo?26+usd(v[v.length-1]).length*8.2:8,T=16,Bt=eixo?28:8,x=i=>L+(W-L-R)*i/(P.length-1),y=k=>T+(H-T-Bt)*(1-(k-lo)/(hi-lo));
  const pts=P.map((p,i)=>x(i).toFixed(1)+','+y(p.v).toFixed(1)).join(' '),u=P.length-1,f=s=>dt(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  el.innerHTML=`<polygon points="${x(0)},${H-Bt} ${pts} ${x(u)},${H-Bt}" fill="#b3122d" opacity=".42"/><line x1="0" x2="${W-R}" y1="${y(P[0].v)}" y2="${y(P[0].v)}" stroke="#c3b39d" stroke-dasharray="3 6"/><polyline points="${pts}" fill="none" stroke="#e8b95f" stroke-width="3.5" stroke-linejoin="round"/><circle cx="${x(u)}" cy="${y(v[u])}" r="6" fill="#e8b95f"/>`+
   (eixo?`<text x="${x(u)+12}" y="${y(v[u])+5}" fill="#fff6e8" font-size="15" font-weight="700">${usd(v[u])}</text><text x="0" y="${H-7}" fill="#c3b39d" font-size="13">Início</text><text x="${x(u)}" y="${H-7}" fill="#c3b39d" font-size="13" text-anchor="end">${f(P[u].d)}</text>`:'');
}
const olho=new ResizeObserver(()=>{if(tela==='banca')linha($('gB'),serie(),true);if(tela==='carreiras')carreiras();if(tela==='perfil'&&olhoW!==innerWidth){olhoW=innerWidth;perfil();}if(tela==='mesa'){const sm=innerWidth<=560;if(sm!==eraSm){eraSm=sm;mesa();}}});let eraSm=innerWidth<=560,olhoW=innerWidth;

// ================= CARREIRAS =================
function carreiras(){
  const mes=hoje().slice(0,7);
  $('cJ').innerHTML=[...ativos(),...ordJ().filter(j=>j.off)].map(j=>{const q=j.id,L=D.dias.filter(d=>d.q===q),s=soma(L),Pz=D.premios.filter(p=>p.q===q),mp=Math.max(0,...Pz.map(p=>p.v)),lm=soma(L.filter(d=>d.d.startsWith(mes))).l;
    const ls=L.map(lucro),pos=L.filter(d=>d.m).map(d=>d.m).concat(Pz.filter(p=>p.c).map(p=>p.c)),pd=ls.filter(x=>x>0).length;
    const F=[['Entrada máxima',j.lim?usd(j.lim):'Não definida'],['Torneios',s.n],['Gasto em entradas',usd(s.b)],['Ganho em prêmios',usd(s.p)],['ROI',roi(s.roi)],['Premiado em',s.itm==null?'–':p1(s.itm)+'% dos torneios'],['Melhor colocação',pos.length?Math.min(...pos)+'º':'–'],['Maior prêmio do mural',mp?usd(mp):'–'],['Melhor dia',ls.length?sinal(Math.max(...ls)):'–'],['Pior dia',ls.length?sinal(Math.min(...ls)):'–'],['Dias no lucro',L.length?`${pd} de ${L.length}`:'–']];
    return `<article class="${j.off?'off':''}"><div class="cab" style="background:${corJ(j)}">${avatar({...j}).replace(/ style="[^"]*"/,'')}<div><h2>${esc(curto(j))}</h2><p>${j.ap&&j.ap!==j.nome?esc(j.nome)+'<br>':''}${esc([j.nick,j.sala].filter(Boolean).join(', ')||'Sala e nick não cadastrados')}${j.off?'<br>Fora do time':''}</p></div><b>${sinal(s.l)}</b></div><div class="c"><svg id="g_${esc(q)}" aria-hidden="true"></svg>${j.mt?`<div class="meta" style="padding:0 0 14px;margin:0"><p><strong>Meta do mês: ${usd(j.mt)}</strong><span class="mudo">${lm>=j.mt?'Batida':sinal(lm)+' até agora'}</span></p>${barraMeta(lm,j.mt)}</div>`:''}<dl>${F.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${j.o?`<p class="obs">${esc(j.o)}</p>`:''}<button type="button" class="bt" data-j="${esc(q)}">Editar cadastro</button>${window.FT?.dono&&!j.off&&q!==FT.q?` <button type="button" class="bt" data-cod="${esc(q)}">Gerar código de acesso</button><p class="mudo" role="status" style="margin-top:10px"></p>`:''}</div></article>`;}).join('')||'<p class="mudo">Nenhum jogador cadastrado.</p>';
  for(const j of D.jogadores){let a=0;const el=$('g_'+j.id);if(el)linha(el,[{v:0},...D.dias.filter(d=>d.q===j.id).sort((x,y)=>x.d.localeCompare(y.d)).map(d=>({v:a=c2(a+lucro(d))}))],false);}
}
$('cJ').onclick=async e=>{const k=e.target.closest('[data-cod]');if(k){const p=k.nextElementSibling;k.disabled=true;try{p.textContent='Código: '+await FT.convite(k.dataset.cod)+'. Vale 7 dias e só um uso. Mande para o jogador entrar em “Tenho um código de convite”.';}catch(x){p.textContent=x.message;}k.disabled=false;return;}const b=e.target.closest('[data-j]');if(b)abre('jog',b.dataset.j);};

// ================= PRÊMIOS =================
function premios(){
  const L=[...D.premios].sort((a,b)=>b.d.localeCompare(a.d)||(b.ts||0)-(a.ts||0));
  $('pM').className=L.length?'mur':'';
  $('pM').innerHTML=L.length?L.map(p=>`<button type="button" class="fig" data-id="${esc(p.id)}">${p.f?`<img src="${urlFoto(p.f)}" alt="Foto do prêmio: ${esc(p.t)}" loading="lazy">`:''}<div><b>${usd(p.v)}</b><strong>${p.c?esc(p.c)+'º, ':''}${esc(p.t)}</strong><small>${esc(nomeJ(p.q))}, ${dt(p.d).toLocaleDateString('pt-BR')}</small></div></button>`).join('')
   :'<div class="vaz"><img src="logo.png" alt="" style="width:210px;max-width:70%;height:auto"><h2>O primeiro troféu vai aqui</h2><p>Coloque a foto, o torneio e quanto ganharam.</p></div>';
}
$('pM').onclick=e=>{const b=e.target.closest('.fig');if(!b)return;const p=D.premios.find(x=>x.id===b.dataset.id);if(!p)return;
  $('foC').innerHTML=(p.f?`<img src="${urlFoto(p.f)}" alt="">`:'')+`<h2>${usd(p.v)}</h2><p style="margin:6px 0 16px">${p.c?esc(p.c)+'º, ':''}${esc(p.t)}. ${esc(nomeJ(p.q))}, ${dt(p.d).toLocaleDateString('pt-BR')}</p>`;$('foE').onclick=()=>{$('dFoto').close();abre('premio',p.id);};$('dFoto').showModal();};
async function encolhe(f){
  try{const u=URL.createObjectURL(f),im=new Image();im.src=u;await im.decode();const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);return await new Promise((r,j)=>c.toBlob(b=>b?r(b):j(),'image/jpeg',.85));}
  catch(e){throw new Error('Não consegui abrir essa foto. Use JPG ou PNG.');}
}

// ================= FORMULÁRIOS =================
const F={k:null,id:null,q:'p1',t:'aporte'};const DLG={dia:'dDia',mov:'dMov',conf:'dConf',premio:'dPre',jog:'dJog',jogo:'dJogo'},COL={dia:'dias',mov:'movs',premio:'premios',jog:'jogadores',jogo:'jogos'};
const txt=v=>v==null||v===''?'':String(v).replace('.',',');
const paraForm=()=>ordJ().filter(j=>!j.off||j.id===F.q);
function quem(){for(const e of ['ddQ','dpQ'])chips($(e),paraForm().map(j=>[j.id,curto(j)]),F.q,v=>{F.q=v;quem();});
  chips($('dmQ'),Object.keys(TIPO).map(k=>[k,TIPO[k][0]]),F.t,v=>{F.t=v;F.c='';quem();});$('dmH').textContent=TIPO[F.t][2];
  chips($('dmJ'),[['','Time'],...paraForm().map(j=>[j.id,curto(j)])],F.q,v=>{F.q=v;quem();});
  $('dmCb').hidden=!CATS[F.t];if(CATS[F.t])chips($('dmC'),CATS[F.t].map(x=>[x,x]),F.c,v=>{F.c=v;quem();});
  $('djC').innerHTML=CORES.map((c,i)=>`<button type="button" data-v="${i}" style="background:${c}" aria-pressed="${i===F.cor}" aria-label="${['Vermelho','Dourado','Azul','Verde','Roxo','Grafite'][i]}"></button>`).join('');
  chips($('djS2'),[['','No time'],['1','Fora do time']],F.off?'1':'',v=>{F.off=!!v;quem();});}
$('djC').onclick=e=>{const b=e.target.closest('button');if(b){F.cor=+b.dataset.v;quem();}};
function abre(k,id,pre={}){
  const x=id?D[COL[k]].find(y=>y.id===id):null;if(id&&!x)return;F.k=k;F.id=id||null;F.q=k==='mov'?(x?.q||''):x?.q||pre.q||(ativos().some(j=>j.id===F.q)?F.q:ativos()[0]?.id||'');F.t=k==='mov'&&x?x.t:'aporte';F.c=k==='mov'&&x?.c||'';F.cor=k==='jog'?x?.cor??D.jogadores.length%CORES.length:0;F.off=!!x?.off;F.foto=x?.f||null;
  for(const e of ['ddE','dmE','dfE','dpE','djE','dgE'])$(e).hidden=true;for(const b of ['ddX','dmX','dpX','djX','dgX']){$(b).hidden=!id;$(b).textContent='Apagar';}
  quem();
  if(k==='dia'){$('ddT').textContent=x?'Editar o dia':'Fechar o dia';$('ddData').value=x?.d||hoje();for(const [e,c] of [['ddN','n'],['ddB','b'],['ddP','p'],['ddI','i'],['ddM','m'],['ddO','o']])$(e).value=c==='o'?x?.o||'':txt(x?.[c]);previa();}
  if(k==='mov'){$('dmT').textContent=x?'Editar lançamento':'Novo lançamento';$('dmData').value=x?.d||hoje();$('dmV').value=txt(x?.v);$('dmO').value=x?.o||'';}
  if(k==='conf'){$('dfB').value=txt(D.conf.b0);$('dfM').value=txt(D.conf.mt);$('dfC').value=txt(D.conf.cb);}
  if(k==='jog'){$('djT').textContent=x?'Editar jogador':'Cadastrar jogador';for(const [e,c] of [['djN','nome'],['djA','ap'],['djS','sala'],['djK','nick'],['djO','o']])$(e).value=x?.[c]||'';for(const [e,c] of [['djM','mt'],['djL','lim']])$(e).value=txt(x?.[c]);$('djF').value='';$('djF').disabled=pronto&&!assets;$('djFl').firstChild.textContent=pronto&&!assets?'Foto (só para quem tem acesso de editor)':x?.f?'Trocar a foto':'Foto';}
  if(k==='jogo'){$('dgT').textContent=x?'Editar jogo':'Cadastrar jogo';$('dgN').value=x?.n||'';$('dgS').value=x?.s||'PokerStars';$('dgH').value=x?.h||'';$('dgB').value=txt(x?.b);$('dgG').value=txt(x?.g);F.tp=x?.tp||'Normal';F.ds=[...(x?.ds||[0,1,2,3,4,5,6])];chipsJogo();}
  if(k==='premio'){$('dpT').textContent=x?'Editar prêmio':'Adicionar prêmio';$('dpN').value=x?.t||'';$('dpV').value=txt(x?.v??pre.v);$('dpC').value=txt(x?.c??pre.c);$('dpData').value=x?.d||pre.d||hoje();$('dpF').value='';$('dpFl').firstChild.textContent=x?.f?'Trocar a foto':'Foto';$('dpF').disabled=pronto&&!assets;if(pronto&&!assets)$('dpFl').firstChild.textContent='Foto (só para quem tem acesso de editor)';}
  $(DLG[k]).showModal();
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-abre]');if(a)abre(a.dataset.abre);if(e.target.closest('[data-fecha]'))e.target.closest('dialog').close();});
function previa(){const b=num($('ddB').value),p=num($('ddP').value);if(isNaN(b)||isNaN(p)||!($('ddB').value+$('ddP').value)){$('ddR').textContent='';return;}const l=c2(p-b);$('ddR').innerHTML=`Resultado do dia: <span class="${cor(l)}">${sinal(l)}</span>`;}
$('ddB').oninput=$('ddP').oninput=previa;
const erro=(e,t)=>{$(e).textContent=t;$(e).hidden=false;};
async function envia(ev,er,faz){ev.preventDefault();$(er).hidden=true;const b=ev.target.querySelector('[type=submit]');b.disabled=true;try{await faz();}catch(x){erro(er,x.message||'Não consegui salvar.');}b.disabled=false;}
const inteiro=(v,n)=>{const x=num(v);if(isNaN(x)||x%1)throw new Error(n+' precisa ser um número inteiro.');return x;};
const data=e=>{if(!$(e).value)throw new Error('Escolha a data.');return $(e).value;};
$('fDia').onsubmit=ev=>envia(ev,'ddE',async()=>{
  const n=inteiro($('ddN').value,'O total de torneios'),b=num($('ddB').value),p=num($('ddP').value),m=inteiro($('ddM').value,'A melhor colocação');let i=inteiro($('ddI').value,'As vezes que premiou');
  if(!n)throw new Error('Coloque quantos torneios foram jogados.');if(isNaN(b)||isNaN(p))throw new Error('Confira os valores em dólar.');
  if(p>0&&!i)i=1;if(i>n)throw new Error('Premiou mais vezes do que jogou? Confira os números.');if(i>0&&!p)throw new Error('Se premiou, coloque o total ganho em prêmios.');
  if(!F.q)throw new Error('Cadastre um jogador primeiro.');const d=data('ddData'),v={d,q:F.q,n,b:c2(b),p:c2(p),i,m:m||null,o:$('ddO').value.trim(),ts:D.dias.find(x=>x.id===F.id)?.ts||Date.now()},novo=!F.id;
  await grava('dias',F.id||novoId(),v);$('dDia').close();if(novo&&p>0)abre('premio',null,{q:v.q,v:v.i===1?v.p:null,c:v.m,d});});
const opc=(e,n)=>{const v=num($(e).value);if(isNaN(v))throw new Error('Confira: '+n+'.');return v?c2(v):null;};
$('fMov').onsubmit=ev=>envia(ev,'dmE',async()=>{const v=num($('dmV').value);if(!(v>0))throw new Error('Coloque um valor maior que zero.');const ant=D.movs.find(x=>x.id===F.id);
  if(TIPO[F.t][1]<0&&c2(bancaAtual()-(ant?valM(ant):0)-v)<0)throw new Error(`A banca não tem esse valor. Hoje ela está em ${usd(bancaAtual())}.`);if(F.t==='saque'&&!F.q)throw new Error('Escolha quem está sacando.');
  await grava('movs',F.id||novoId(),{d:data('dmData'),t:F.t,v:c2(v),q:F.q||null,c:F.c||null,o:$('dmO').value.trim(),ts:ant?.ts||Date.now()});$('dMov').close();});
$('fConf').onsubmit=ev=>envia(ev,'dfE',async()=>{const b=num($('dfB').value);if(isNaN(b))throw new Error('Confira a banca inicial.');await grava('conf','geral',{b0:c2(b),mt:opc('dfM','a meta'),cb:opc('dfC','a cotação')});$('dConf').close();});
async function sobe(f){if(!assets)throw new Error('Para subir foto, abra a página com acesso de editor.');const m=await encolhe(f);return (await assets.upload(m).catch(x=>{throw new Error('A foto não subiu. '+(x?.message||'Tente de novo.'));})).id;}
$('fJog').onsubmit=ev=>envia(ev,'djE',async()=>{const nome=$('djN').value.trim(),ant=jog(F.id);if(!nome)throw new Error('Coloque o nome do jogador.');
  const v={nome,ap:$('djA').value.trim(),sala:$('djS').value.trim(),nick:$('djK').value.trim(),mt:opc('djM','a meta'),lim:opc('djL','a entrada máxima'),o:$('djO').value.trim(),cor:F.cor,off:F.off,ts:ant?.ts||Date.now()};
  const f=$('djF').files[0],velha=F.foto;if(f){$('djG').textContent='Enviando foto…';try{F.foto=await sobe(f);$('djF').value='';}finally{$('djG').textContent='Salvar jogador';}}
  await grava('jogadores',F.id||novoId(),{...v,f:F.foto||null});if(velha&&velha!==F.foto)assets?.delete(velha).catch(()=>{});$('dJog').close();});
$('fPre').onsubmit=ev=>envia(ev,'dpE',async()=>{const v=num($('dpV').value),t=$('dpN').value.trim(),c=inteiro($('dpC').value,'A colocação'),f=$('dpF').files[0],d=data('dpData');if(!t)throw new Error('Coloque o nome do torneio.');if(!(v>0))throw new Error('Coloque o valor do prêmio.');
  let foto=F.foto;if(f){if(!assets)throw new Error('Para subir foto, abra a página com acesso de editor.');$('dpS').textContent='Enviando foto…';try{const m=await encolhe(f);foto=(await assets.upload(m).catch(x=>{throw new Error('A foto não subiu. '+(x?.message||'Tente de novo.'));})).id;}finally{$('dpS').textContent='Salvar prêmio';}}
  const velha=F.foto;F.foto=foto;await grava('premios',F.id||novoId(),{d,q:F.q,t,v:c2(v),c:c||null,f:foto||null,ts:D.premios.find(x=>x.id===F.id)?.ts||Date.now()});if(velha&&velha!==foto)assets?.delete(velha).catch(()=>{});$('dPre').close();});
for(const [b,er] of [['ddX','ddE'],['dmX','dmE'],['dpX','dpE'],['djX','djE'],['dgX','dgE']])$(b).onclick=async()=>{if(F.k==='jog'&&[D.dias,D.movs,D.premios,D.plano].some(l=>l.some(x=>x.q===F.id))){erro(er,'Esse jogador tem lançamentos salvos. Marque “Fora do time” para não perder o histórico.');return;}if($(b).textContent==='Apagar'){$(b).textContent='Apagar mesmo?';return;}try{const f=(F.k==='premio'||F.k==='jog')&&F.foto;await grava(COL[F.k],F.id,null);if(f)assets?.delete(f).catch(()=>{});$(DLG[F.k]).close();}catch(x){erro(er,x.message);}};

// ================= GRADE =================
const G={d:hoje(),q:'',fi:'cabe',bu:'',it:null};
const TPS=['Normal','Bounty','Mystery','Turbo','Satélite'],DS=['dom','seg','ter','qua','qui','sex','sáb'];
const ROT=[['treino','Treinar 15 minutos antes de abrir as mesas'],['rever','Rever as mãos difíceis da última reta'],['pausa','Fazer as pausas'],['fim','Fechar o dia na banca']];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const mais=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d);};
const ordH=h=>(h<'06:00'?'1':'0')+h; // madrugada fica no fim da reta
const pid=(d,q)=>d+'_'+q,planoDe=(d,q)=>D.plano.find(p=>p.id===pid(d,q));
const contas=p=>{const I=p?.it||[],J=I.filter(x=>x.st!=='p'),g=c2(J.reduce((a,x)=>a+x.e*x.b,0)),pr=c2(I.reduce((a,x)=>a+(x.p||0),0));return {n:I.length,e:J.reduce((a,x)=>a+x.e,0),g,pr,pl:c2(I.filter(x=>x.st==='p').reduce((a,x)=>a+x.b,0)),l:c2(pr-g),vivo:I.filter(x=>x.st==='j').length};};
let filaP=Promise.resolve();
// muda o plano na tela na hora e grava em ordem
function mudaPlano(fn){
  if(!pronto){avisa('Os dados ainda estão abrindo. Tente de novo em alguns segundos.');return;}
  const ant=[...D.plano].filter(p=>p.q===G.q&&p.lim&&p.d<G.d).sort((a,b)=>b.d.localeCompare(a.d))[0],p=JSON.parse(JSON.stringify(planoDe(G.d,G.q)||{d:G.d,q:G.q,it:[],lim:ant?.lim||null,ck:{}}));
  fn(p);const id=pid(p.d,p.q);delete p.id;aplica('plano',id,p);grade();
  if(modo!=='conta'){local();return;}
  filaP=filaP.then(()=>db.doc('plano/'+id).set(p)).catch(()=>avisa('A grade não foi salva. Confira se você tem acesso de edição e recarregue a página.'));
}
function grade(){
  if(!jog(G.q))G.q=ativos()[0]?.id||'';
  chips($('gQ'),ativos().map(j=>[j.id,curto(j)]),G.q,v=>{G.q=v;grade();});
  const d0=dt(G.d),P=planoDe(G.d,G.q),c=contas(P),hj=hoje(),seg=mais(G.d,-((d0.getDay()+6)%7)),t=d0.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  $('gT').textContent=G.d===hj?'Grade de hoje':t[0].toUpperCase()+t.slice(1);
  $('gS').innerHTML='<button class="bt" type="button" data-d="'+mais(G.d,-7)+'" aria-label="Semana anterior">‹</button>'+[0,1,2,3,4,5,6].map(k=>{const s=mais(seg,k),q=contas(planoDe(s,G.q));return `<button type="button" class="d${s===hj?' hj':''}" data-d="${s}" aria-pressed="${s===G.d}">${DS[dt(s).getDay()]}<b>${+s.slice(8)}</b>${q.n?q.n+(q.n===1?' jogo':' jogos'):'livre'}</button>`;}).join('')+'<button class="bt" type="button" data-d="'+mais(G.d,7)+'" aria-label="Próxima semana">›</button>';
  $('gN').innerHTML=`<div class="g${c.l<0?' ruim':''}"><b>${sinal(c.l)}</b>resultado do dia</div>`+[[c.n,c.n===1?'torneio na grade':'torneios na grade'],[usd(c.g),`gasto em ${c.e} ${c.e===1?'entrada':'entradas'}`],[usd(c.pl),'ainda planejado'],[usd(c.pr),'em prêmios']].map(([b,s])=>`<div><b>${b}</b>${s}</div>`).join('');
  const tot=c2(c.g+c.pl),lim=P?.lim,foc=document.activeElement?.id==='gLi',val=foc?$('gLi').value:null;
  if(!foc){$('gL').innerHTML=`<div class="lim"><label for="gLi" style="display:inline">Limite de gasto do dia (US$)</label><input id="gLi" inputmode="decimal" autocomplete="off" value="${txt(lim)}"><button class="bt" type="button" id="gLs">Salvar</button></div>`+(lim?`<p><strong>${tot>lim?`A grade passa ${usd(c2(tot-lim))} do limite`:`Sobram ${usd(c2(lim-tot))}`}</strong><span class="mudo">${usd(tot)} de ${usd(lim)}, sem contar reentradas futuras</span></p>${barraMeta(tot,lim).replace('width:','background:var('+(tot>lim?'--perde':'--ficha')+');width:')}`:'<p class="mudo">Com um limite, a grade avisa quando o dia passa do combinado.</p>');
    $('gLs').onclick=()=>{const v=num($('gLi').value);if(isNaN(v)){avisa('Confira o valor do limite.');return;}avisa('');mudaPlano(p=>{p.lim=v?c2(v):null;});};$('gLi').onkeydown=e=>{if(e.key==='Enter'){e.target.blur();$('gLs').click();}};}
  const ag=new Date(),mAg=ag.getHours()*60+ag.getMinutes(),I=[...(P?.it||[])].sort((a,b)=>ordH(a.h).localeCompare(ordH(b.h)));
  $('gA').innerHTML=I.length?I.map(x=>{const [hh,mm]=x.h.split(':').map(Number),f=hh*60+mm-mAg,av=G.d===hj&&x.st==='p'?(f>0&&f<=60?`<span class="est">em ${f} min</span>`:f<=0&&f>-120?`<span class="est al">começou há ${-f} min</span>`:''):'';
    return `<div class="ag ${x.st==='j'?'jo':x.st==='f'?'fi':''}" data-u="${esc(x.u)}"><time>${esc(x.h)}</time><div><strong>${esc(x.n)}</strong>${x.st==='j'?'<span class="est">jogando</span>':av}<p>${esc(x.s||'')}${x.s?', ':''}${usd(x.b)}${x.e>1?` × ${x.e} entradas`:''}${x.st==='f'?x.p?`, prêmio de ${usd(x.p)}`:', não premiou':''}${x.c?`, ${esc(x.c)}º lugar`:''}</p></div>${x.st==='f'?`<b class="v ${cor((x.p||0)-x.e*x.b)}">${sinal(c2((x.p||0)-x.e*x.b))}</b>`:'<span></span>'}<div class="ac" style="grid-column:2/-1;justify-content:flex-start">${x.st==='p'?'<button class="bt ouro" data-a="entra">Entrei</button><button class="bt" data-a="tira">Tirar</button>':x.st==='j'?'<button class="bt ouro" data-a="fim">Acabou</button><button class="bt" data-a="re">+1 reentrada</button>':'<button class="bt" data-a="fim">Corrigir</button>'}</div></div>`;}).join('')
    :`<p class="mudo" style="padding:10px 0">${pronto?'Nenhum torneio neste dia. Escolha na lista de jogos disponíveis.':'Abrindo…'}</p>`;
  const fech=D.dias.find(x=>x.id==='g_'+pid(G.d,G.q));$('gF').disabled=!c.e;$('gF').textContent=fech?'Atualizar o fechamento na banca':'Fechar o dia na banca';
  $('gFm').textContent=c.vivo?`${c.vivo} ${c.vivo===1?'torneio ainda está':'torneios ainda estão'} em andamento.`:fech?`Na banca: ${sinal(lucro(fech))} em ${fech.n} ${fech.n===1?'entrada':'entradas'}.`:'';
  $('gC').innerHTML=ROT.map(([k,t])=>`<label><input type="checkbox" id="ck_${k}" data-k="${k}"${P?.ck?.[k]?' checked':''}>${t}</label>`).join('');
  $('gCop').disabled=!planoDe(mais(G.d,-7),G.q)?.it?.length;
  listaJogos(P);
}
const maxEnt=()=>{const b=Math.max(0,bancaAtual())/B.regra,l=jog(G.q)?.lim;return Math.floor((l?Math.min(b,l):b)*100)/100;};
function listaJogos(P){
  const mx=maxEnt(),w=dt(G.d).getDay(),L=D.jogos.filter(j=>j.ds.includes(w)&&(!G.bu||(j.n+' '+(j.s||'')).toLowerCase().includes(G.bu.toLowerCase()))),cab=L.filter(j=>j.b<=mx),V=(G.fi==='cabe'?cab:L).sort((a,b)=>ordH(a.h).localeCompare(ordH(b.h)));
  chips($('gFi'),[['cabe',`Cabem na banca (${cab.length})`],['todos',`Todos do dia (${L.length})`]],G.fi,v=>{G.fi=v;listaJogos(planoDe(G.d,G.q));});
  $('gBn').textContent=`Entrada máxima hoje: ${usd(mx)}${jog(G.q)?.lim&&jog(G.q).lim<=mx?', pelo cadastro do jogador':`, com ${B.regra} entradas na banca`}.`;
  $('gJ').innerHTML=V.length?V.map(j=>{const ja=(P?.it||[]).some(x=>x.j===j.id);return `<div class="ag" data-j="${esc(j.id)}"><time>${esc(j.h)}</time><div><strong>${esc(j.n)}</strong>${j.b>mx?'<span class="est al">acima da banca</span>':''}<p>${esc([j.s,j.tp!=='Normal'&&j.tp,j.g&&usd(j.g)+' garantidos'].filter(Boolean).join(', '))}</p></div><b class="v">${usd(j.b)}</b><div class="ac" style="grid-column:2/-1;justify-content:flex-start"><button class="bt${ja?'':' ouro'}" data-a="poe"${ja?' disabled':''}>${ja?'Já está na grade':'Colocar na grade'}</button><button class="bt" data-a="edita">Editar</button></div></div>`;}).join('')
    :`<p class="mudo" style="padding:10px 0">${!D.jogos.length?'Nenhum jogo cadastrado ainda.':L.length?'Nenhum jogo deste dia cabe na banca com essa regra. Cadastre jogos mais baratos ou veja todos.':'Nenhum jogo neste dia da semana.'}</p>`;
}
$('gS').onclick=e=>{const b=e.target.closest('[data-d]');if(b){G.d=b.dataset.d;grade();}};
$('gBu').oninput=e=>{G.bu=e.target.value.trim();listaJogos(planoDe(G.d,G.q));};
$('gJ').onclick=e=>{const a=e.target.closest('[data-a]'),j=a&&D.jogos.find(x=>x.id===a.closest('[data-j]').dataset.j);if(!j)return;if(a.dataset.a==='edita')return abre('jogo',j.id);if(!G.q){avisa('Cadastre um jogador primeiro.');return;}
  mudaPlano(p=>p.it.push({u:novoId(),j:j.id,n:j.n,s:j.s||'',h:j.h,b:j.b,e:0,st:'p'}));};
$('gA').onclick=e=>{const a=e.target.closest('[data-a]');if(!a)return;const u=a.closest('[data-u]').dataset.u,k=a.dataset.a;
  if(k==='fim'){const x=planoDe(G.d,G.q).it.find(y=>y.u===u);G.it=u;$('diT').textContent=x.n;$('diE').value=x.e||1;$('diB').value=txt(x.b);$('diP').value=txt(x.p||'');$('diC').value=txt(x.c||'');$('diEr').hidden=true;$('dIt').showModal();return;}
  mudaPlano(p=>{const x=p.it.find(y=>y.u===u);if(!x)return;if(k==='tira')p.it=p.it.filter(y=>y.u!==u);if(k==='entra'){x.st='j';x.e=1;}if(k==='re')x.e++;});};
$('fIt').onsubmit=ev=>envia(ev,'diEr',async()=>{const e=inteiro($('diE').value,'O número de entradas'),b=num($('diB').value),p=num($('diP').value),c=inteiro($('diC').value,'A colocação');if(!e)throw new Error('Coloque pelo menos 1 entrada.');if(isNaN(b)||isNaN(p))throw new Error('Confira os valores em dólar.');
  mudaPlano(q=>{const x=q.it.find(y=>y.u===G.it);if(x)Object.assign(x,{e,b:c2(b),p:c2(p),c:c||null,st:'f'});});$('dIt').close();});
$('diX').onclick=()=>{mudaPlano(p=>{p.it=p.it.filter(y=>y.u!==G.it);});$('dIt').close();};
$('gC').onchange=e=>{const k=e.target.dataset.k,v=e.target.checked;mudaPlano(p=>{p.ck={...(p.ck||{}),[k]:v};});};
$('gCop').onclick=()=>{const o=planoDe(mais(G.d,-7),G.q);if(o)mudaPlano(p=>{for(const x of o.it)if(!p.it.some(y=>x.j?y.j===x.j:y.n===x.n&&y.h===x.h))p.it.push({u:novoId(),j:x.j||null,n:x.n,s:x.s||'',h:x.h,b:x.b,e:0,st:'p'});});};
$('gF').onclick=async()=>{const P=planoDe(G.d,G.q),c=contas(P),id='g_'+pid(G.d,G.q),b=$('gF');if(!c.e)return;
  if(c.vivo){$('gFm').textContent=`Marque “Acabou” ${c.vivo===1?'no torneio que ainda está':`nos ${c.vivo} torneios que ainda estão`} em andamento.`;return;}
  if(D.dias.some(x=>x.d===G.d&&x.q===G.q&&x.id!==id)){$('gFm').textContent='Esse dia já foi fechado à mão no Financeiro. Apague aquele lançamento antes, para não contar duas vezes.';return;}
  const pr=P.it.filter(x=>x.p>0),pos=P.it.filter(x=>x.c).map(x=>x.c),ant=D.dias.find(x=>x.id===id);b.disabled=true;
  try{await filaP;await grava('dias',id,{d:G.d,q:G.q,n:c.e,b:c.g,p:c.pr,i:pr.length,m:pos.length?Math.min(...pos):null,o:ant?.o||'',ts:ant?.ts||Date.now()});mudaPlano(p=>{p.ck={...(p.ck||{}),fim:true};});}catch(x){$('gFm').textContent=x.message;b.disabled=false;}};
function chipsJogo(){chips($('dgP'),TPS.map(t=>[t,t]),F.tp,v=>{F.tp=v;chipsJogo();});
  $('dgD').innerHTML=[1,2,3,4,5,6,0].map(k=>`<button type="button" data-v="${k}" aria-pressed="${F.ds.includes(k)}">${DS[k]}</button>`).join('');$('dgD').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=+b.dataset.v;F.ds=F.ds.includes(k)?F.ds.filter(x=>x!==k):[...F.ds,k];chipsJogo();};}
$('fJogo').onsubmit=ev=>envia(ev,'dgE',async()=>{const n=$('dgN').value.trim(),h=$('dgH').value,b=num($('dgB').value);if(!n)throw new Error('Coloque o nome do torneio.');if(!h)throw new Error('Coloque o horário.');if(!(b>=0))throw new Error('Confira o valor da entrada.');if(!F.ds.length)throw new Error('Escolha pelo menos um dia da semana.');
  await grava('jogos',F.id||novoId(),{n,s:$('dgS').value.trim(),h,b:c2(b),g:opc('dgG','o garantido'),tp:F.tp,ds:F.ds,ts:D.jogos.find(x=>x.id===F.id)?.ts||Date.now()});$('dJogo').close();});
setInterval(()=>{if(tela==='grade'&&!document.querySelector('dialog[open]')&&!$('grade').contains(document.activeElement))grade();},60000);

// ================= PERFIL =================
// quem está usando: lembrado no aparelho e na conta de quem abre
const E={q:null};try{E.q=window.FT?.q||localStorage.getItem('ft_eu')||null;}catch(e){}
const euJ=()=>E.q?jog(E.q):null;
function assume(q){E.q=q;try{localStorage.setItem('ft_eu',q);}catch(e){}const seguro=!tSujo;if(seguro)T.q=q;G.q=q;F.q=q;}
if(E.q)assume(E.q);
let docEu=null;
async function buscaEu(){try{const u=await claude.use('user'),id=u&&await u.id();if(!id)return;docEu=db.doc('data/users/'+id+'/perfil');const s=await docEu.get();if(s.exists&&s.data().q&&!E.q&&jog(s.data().q)){assume(s.data().q);desenha();}else if(E.q&&jog(E.q)&&s.data()?.q!==E.q)await docEu.set({q:E.q});}catch(e){}}
function topoEu(){const j=euJ();$('hEu').innerHTML=j?avatar(j)+`<span>${esc(curto(j).split(' ')[0])}</span>`:'<span class="av" style="background:var(--feltro)" aria-hidden="true">?</span><span>Meu perfil</span>';$('hEu').setAttribute('aria-label',j?'Meu perfil: '+curto(j):'Escolher meu perfil');}
function perfil(){
  const j=euJ(),el=$('perfil');
  if(!j){el.innerHTML=pronto?`<h2>Quem é você?</h2><p style="margin-top:8px;font-size:17px">Escolha uma vez. O app abre sempre no seu perfil.</p><div class="esc">${ativos().map(x=>`<button type="button" data-eu="${esc(x.id)}" style="background:${corJ(x)}">${avatar(x).replace(/ style="[^"]*"/,'')}${esc(curto(x))}</button>`).join('')}</div><button class="bt" type="button" data-abre="jog" style="margin-top:18px">Não estou na lista: cadastrar</button>`:'<p class="mudo">Abrindo…</p>';return;}
  const q=j.id,h=hoje(),mes=h.slice(0,7),L=D.dias.filter(d=>d.q===q).sort((a,b)=>a.d.localeCompare(b.d)),s=soma(L),sm=soma(L.filter(d=>d.d.startsWith(mes))),P=planoDe(h,q),c=contas(P),Pz=D.premios.filter(p=>p.q===q).sort((a,b)=>b.d.localeCompare(a.d)),tr=Object.entries(D.treino[q]||{}),tn=tr.reduce((a,[,e])=>a+e.n,0),tk=tr.reduce((a,[,e])=>a+e.k,0),pos=[...L.filter(d=>d.m).map(d=>d.m),...Pz.filter(p=>p.c).map(p=>p.c)],ls=L.map(lucro);
  const ag=new Date(),hm=String(ag.getHours()).padStart(2,'0')+':'+String(ag.getMinutes()).padStart(2,'0'),prox=[...(P?.it||[])].filter(x=>x.st==='p').sort((a,b)=>ordH(a.h).localeCompare(ordH(b.h))).find(x=>ordH(x.h)>=ordH(hm)),pior=tr.filter(([,e])=>e.n-e.k).sort((x,y)=>x[1].k/x[1].n-y[1].k/y[1].n)[0];
  const CQ=[['Primeira reta','Fechar o primeiro dia',L.length>0],['No dinheiro','Premiar em um torneio',s.i>0],['Dia verde','Terminar um dia no lucro',ls.some(x=>x>0)],['Mesa final','Terminar entre os 9 primeiros',pos.some(x=>x<=9)],['Campeão','Ganhar um torneio',pos.includes(1)],['Volume','Jogar 100 torneios',s.n>=100,`${Math.min(s.n,100)} de 100`],['Estudioso','Treinar 100 mãos',tn>=100,`${Math.min(tn,100)} de 100`],['Afiado','80% de acerto em 50 mãos ou mais',tn>=50&&tk/tn>=.8]];
  el.innerHTML=`<div class="capa" style="background:${corJ(j)}">${avatar(j).replace(/ style="[^"]*"/,'')}<div><h2>${esc(curto(j))}</h2><p>${esc([j.nick,j.sala].filter(Boolean).join(', ')||'Coloque sua sala e seu nick')}</p><div class="ch"><button class="bt" type="button" data-edeu>Editar meu perfil</button><a class="bt" href="notas.html" style="text-decoration:none;display:inline-grid;place-items:center">Notas de jogador</a><button class="bt" type="button" data-sai>${window.FT?'Sair da conta':'Trocar de jogador'}</button></div></div><div class="r"><b>${sinal(s.l)}</b>no total</div></div>
  <div class="til" style="margin-top:14px"><div class="g${sm.l<0?' ruim':''}"><b>${sinal(sm.l)}</b>neste mês</div><div><b>${s.n}</b>${s.n===1?'torneio':'torneios'}</div><div><b>${roi(s.roi)}</b>ROI</div><div><b>${s.itm==null?'–':p1(s.itm)+'%'}</b>premiado</div><div><b>${pos.length?Math.min(...pos)+'º':'–'}</b>melhor colocação</div></div>
  ${j.mt?`<div class="meta"><p><strong>Minha meta do mês: ${usd(j.mt)}</strong><span class="mudo">${sm.l>=j.mt?'Meta batida':'Faltam '+usd(c2(j.mt-sm.l))}</span></p>${barraMeta(sm.l,j.mt)}</div>`:''}
  <div class="tri"><div class="cx"><h3>Meu dia</h3><div class="nums" style="margin:14px 0"><div><b>${c.n}</b>${c.n===1?'torneio na grade':'torneios na grade'}</div><div><b class="${cor(c.l)}">${sinal(c.l)}</b>hoje</div></div><p>${prox?`Próximo: <strong>${esc(prox.h)}, ${esc(prox.n)}</strong> (${usd(prox.b)})`:c.vivo?`${c.vivo} em andamento.`:c.n?'Nada mais marcado para hoje.':'Sua grade de hoje está vazia.'}</p><button class="bt ouro" type="button" data-ir="grade" style="margin-top:14px">${c.n?'Abrir minha grade':'Montar minha grade'}</button></div>
  <div class="cx"><h3>Meu treino</h3><div class="nums" style="margin:14px 0"><div><b>${tn?Math.round(tk/tn*100)+'%':'–'}</b>de acerto</div><div><b>${tn}</b>${tn===1?'mão treinada':'mãos treinadas'}</div></div><p>${pior?`Ponto para melhorar: <strong>${esc(pior[0])}</strong>`:tn?'Nenhum erro até agora.':'Comece com 10 mãos para achar seus pontos fracos.'}</p><button class="bt ouro" type="button" data-ir="treino" style="margin-top:14px">Treinar agora</button></div></div>
  <div class="cx" style="margin-top:20px"><h3>Minha evolução</h3><svg id="pG" role="img" aria-label="Lucro acumulado do jogador" style="display:block;width:100%;height:200px;margin-top:10px"></svg></div>
  <div class="cx" style="margin-top:20px"><h3>Conquistas</h3><div class="cq">${CQ.map(([n,t,ok,f])=>`<div class="${ok?'':'no'}"><b>${n}</b>${t}${ok?'':f?`<br>${f}`:'<br>Ainda não'}</div>`).join('')}</div></div>
  <div class="cx" style="margin-top:20px"><div class="barra" style="justify-content:space-between;align-items:center"><h3>Meus prêmios</h3><button class="bt" type="button" data-meup>Adicionar prêmio</button></div>${Pz.length?`<div class="fts">${Pz.map(p=>`<figure>${p.f?`<img src="${urlFoto(p.f)}" alt="Foto do prêmio: ${esc(p.t)}">`:''}<strong>${usd(p.v)}</strong><br>${p.c?esc(p.c)+'º, ':''}${esc(p.t)}</figure>`).join('')}</div>`:'<p class="mudo" style="margin-top:8px">Seus prêmios do mural aparecem aqui.</p>'}</div>`;
  let ac=0;linha($('pG'),[{v:0},...L.map(d=>({d:d.d,v:ac=c2(ac+lucro(d))}))],true);
}
$('perfil').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.eu){assume(d.eu);docEu?.set({q:d.eu}).catch(()=>{});desenha();scrollTo(0,0);}
  else if('edeu' in d)abre('jog',E.q);else if('meup' in d)abre('premio',null,{q:E.q});
  else if('sai' in d){if(window.FT){FT.sair();return;}E.q=null;try{localStorage.removeItem('ft_eu');}catch(x){}desenha();}
  else if(d.ir){if(d.ir==='grade'){G.d=hoje();G.q=E.q;}else if(!tSujo)T.q=E.q;location.hash=d.ir;}};

// ================= REVISAR MÃO =================
const ACS=[['f','Foldei'],['c','Paguei'],['r','Aumentei'],['a','All-in'],['k','Dei check'],['b','Apostei']],NAC={f:'fold',c:'pagar',r:'aumentar',a:'all-in',k:'check',b:'apostar'};
const R0={tn:'',tp:'Normal',tam:8,nv:'',bb:'',an:'',st:'',re:'',pg:'',si:'',bi:'',bv:'',eus:[null,null],mesa:[null,null,null,null,null],eu:null,ag:null,ac:'nada',sz:'',sv:'',es:'padrao',pt:'',ap:'',fez:'',res:'',o:''};
let H={...R0},HR=null,HF='todas',HS=false;
const CTX=['tn','tp','tam','nv','bb','an','st','re','pg','si','bi'];
try{const s=JSON.parse(localStorage.getItem('ft_ctx')||'null');if(s)for(const k of CTX)if(k in s)H[k]=s[k];}catch(e){}
const CAMPOS={hTn:'tn',hNv:'nv',hBb:'bb',hAn:'an',hSt:'st',hRe:'re',hPg:'pg',hSi:'si',hBi:'bi',hBv:'bv',hSz:'sz',hSv:'sv',hPt:'pt',hAp:'ap',hO:'o'};
const faseDe=(re,pg)=>!re||!pg?null:re<=pg?(re<=9?['Mesa final',1.3]:['Já premiado',1.1]):re/pg<=1.05?['Na bolha',1.5]:re/pg<=1.3?['Perto da bolha',1.25]:re/pg<=2?['Meio do torneio',1.1]:['Longe do ITM',1.03];
const topo=p=>{const S=new Set();let c=0;for(const i of ORDEM){if(c/13.26>=p)break;S.add(i);c+=COMBOS[i].length;}return S;};
function eqLista(eu,mesa,L,N=16000){ // equity contra combos com peso [c,d,peso]
  const nb=mesa.length,A=[...eu,...mesa,0,0,0,0,0].slice(0,7),V=[0,0,...mesa,0,0,0,0,0].slice(0,7),us=new Uint8Array(52);let s=0,n=0,tw=0;const ac=L.map(x=>tw+=x[2]);if(!tw)return null;
  for(let k=0;k<N;k++){const r=Math.random()*tw;let a=0,b=ac.length-1;while(a<b){const m=a+b>>1;ac[m]>r?b=m:a=m+1;}const v=L[a];us.fill(0);for(const c of eu)us[c]=1;for(const c of mesa)us[c]=1;us[v[0]]=us[v[1]]=1;V[0]=v[0];V[1]=v[1];
    for(let j=2+nb;j<7;j++){let c;do c=Math.random()*52|0;while(us[c]);us[c]=1;A[j]=V[j]=c;}const x=forca(A,7),y=forca(V,7);s+=x>y?1:x===y?.5:0;n++;}
  return s/n;}
function falta(){const nm=NOMES[H.tam],L=[],bd=H.mesa.filter(c=>c!=null).length;
  if(!(num(H.bb)>0))L.push('o big blind');if(!(num(H.st)>0))L.push('seu stack');if(H.eus.some(c=>c==null))L.push('suas cartas');if(H.eu==null)L.push('sua posição');
  if(H.ac!=='nada'&&H.ag==null)L.push('a posição do agressor');if(['raise','tres'].includes(H.ac)&&!(num(H.sz)>0))L.push('o tamanho do aumento dele');if(H.ac==='allin'&&!(num(H.sv)>0))L.push('o stack dele');
  if(bd===1||bd===2)L.push('o flop completo');if(bd>=3&&!(num(H.pt)>0))L.push('o pote');if(!H.fez)L.push('o que você fez');return L;}
// tudo em big blinds; EV medido contra desistir (0)
function analisa(h){
  const nm=NOMES[h.tam],bb=num(h.bb),S=num(h.st)/bb,SV=num(h.sv)>0?num(h.sv)/bb:S,ante=(num(h.an)||0)*h.tam/bb,ef=Math.min(S,SV),bE=h.tam-1-h.eu,bA=h.ag==null?null:h.tam-1-h.ag,mao=maoDe(...h.eus),bd=h.mesa.filter(c=>c!=null),post=b=>b===0?1:b===1?.5:0;
  const fs=faseDe(num(h.re),num(h.pg)),cobre=S>=SV;let bf=fs?fs[1]:1;if(S>=SV*2)bf=1+(bf-1)/2;
  const bty=h.tp!=='Normal'&&cobre&&num(h.bi)>0&&num(h.si)>0&&num(h.bv)>0?num(h.si)/bb/3*num(h.bv)/num(h.bi):0;
  const R={ev:{},pq:[],nota:'',eq:null,pre:null},pc=v=>Math.round(v*100)+'%',b1=v=>p1(v)+' bb';
  if(fs)R.pq.push(`${fs[0]}: ${num(h.re)} jogadores para ${num(h.pg)} vagas pagas.`+(bf>1.04?` Perder fichas aqui pesa ${p1((bf-1)*100)}% a mais do que ganhar.`:''));
  if(h.tp!=='Normal')R.pq.push(bty?`Você cobre ele: o bounty vale perto de ${b1(bty)} para você.`:cobre?'Preencha os três campos de bounty para a conta incluir o prêmio dele.':'Ele cobre você, então o bounty dele não está em jogo.');
  const fim=(best,txt)=>{R.best=best;R.txt=txt;const f=h.fez,E=R.ev,ev=x=>x in E?E[x]:x==='r'&&'a'in E?E.a:x==='b'&&'r'in E?E.r:null,mel=Math.max(...Object.values(E).filter(v=>v!=null),-1e9),eu=ev(f);
    if(Object.keys(E).length>1&&eu!=null){R.custo=Math.max(0,c2(mel-eu));R.ok=f===best||R.custo<=(R.folga||.15);}else{R.ok=f===best||(best==='r'&&f==='a'&&S<=20)||(best==='a'&&f==='r'&&S<=12);R.custo=null;}return R;};
  // ---- depois do flop
  if(bd.length>=3){
    let V=h.ac==='raise'?abrir(Math.max(1,bA),SV):h.ac==='tres'?defender(bA,Math.max(1,bE)).tres:h.ac==='limp'?ler(LIMP):h.ac==='allin'?nash(ef,Math.max(1,bA),0):h.ag!=null&&bA<bE?defender(bA,Math.max(1,bE)).paga:topo(25);
    V=estilo(V,h.es);const P=num(h.pt)/bb,A=(num(h.ap)||0)/bb,L=vivos(V,[...h.eus,...bd]).map(c=>{const t=tipoDe(c,bd),g=A/P;const w=!A?(t<=2?.6:1):t<=4?1:t===6||t===7?.7:t===5?Math.max(.15,.75-.6*g):(h.es==='loose'?.4:h.es==='tight'?.12:.25);return [c[0],c[1],w];});
    R.eq=eqLista(h.eus,bd,L);if(R.eq==null){R.erro='Com essas cartas, ele não teria nenhuma mão possível. Confira o board.';return R;}
    const rv=bd.length===5,q=R.eq*(rv?1:.92);
    if(A>0){const pg=Math.min(A,S);R.pre=pg*bf/(P+A+(pg>=S?bty:0)+pg*bf);R.ev={f:0,c:c2(q*(P+A+(pg>=ef?bty:0))-(1-q)*pg*bf)};
      R.pq.unshift(`Pagar ${b1(pg)} em um pote de ${b1(P+A)} pede ${pc(R.pre)}. Contra as mãos com que ele aposta assim, você tem ${pc(R.eq)}.`);
      if(R.eq>=.68){R.ev={};R.nota='Mão forte: aumentar por valor rende mais do que só pagar.';return fim(S<=(P+A)*1.5?'a':'r','Aumente por valor');}
      return R.ev.c>0?fim('c','Pague'):fim('f','Desista');}
    R.pq.unshift(`Ninguém apostou ainda. Contra o que ele costuma ter aqui, você ganha ${pc(R.eq)}.`);R.nota='Sem aposta na frente, a recomendação é uma orientação simples, não uma conta exata.';
    return R.eq>=.6?fim(S<=P*1.2?'a':'b','Aposte por valor'):fim('k',R.eq>=.42?'Dê check e controle o pote':'Dê check e desista se ele apostar forte');
  }
  // ---- antes do flop
  if(h.ac==='nada'){
    if(bE===0){R.pq.unshift('Todos foldaram até o big blind: o pote já é seu.');return fim('k','O pote é seu');}
    if(S<=15){const N=nash(S,bE,0),d=N.has(mao);R.S=N;R.c='ca';R.pq.unshift(`Com ${b1(S)} no ${nm[h.eu]}, o equilíbrio é all-in com ${p1(pct(N))}% das mãos. ${MAOS[mao]} ${d?'entra':'fica fora'}.`);if(bf>1.2)R.nota='A conta é em fichas. Perto da bolha, tire as mãos mais fracas da ponta do range.';return fim(d?'a':'f',d?'All-in':'Desista');}
    const N=abrir(bE,S),d=N.has(mao);R.S=N;R.c='cr';R.pq.unshift(`No ${nm[h.eu]} com ${b1(S)}, abra ${p1(pct(N))}% das mãos. ${MAOS[mao]} ${d?'entra':'fica fora'}.`);return fim(d?'r':'f',d?'Abra com raise de 2 a 2,5 bb':'Desista');}
  if(h.ac==='limp'){const N=abrir(Math.min(8,Math.max(1,bE)+2),S),d=N.has(mao);R.S=N;R.c='cr';R.pq.unshift(`Ele só pagou o blind, sinal de mão média ou fraca. Aumente para isolar com ${p1(pct(N))}% das mãos. ${MAOS[mao]} ${d?'entra':'fica fora'}.`);return S<=15&&d?fim('a','All-in para isolar'):fim(d?'r':bE===0?'k':'f',d?'Aumente para 4 bb ou mais':bE===0?'Dê check e veja o flop':'Desista');}
  const all=h.ac==='allin',tres=h.ac==='tres',vb=Math.max(all?SV:num(h.sz)/bb,1);
  if(all){
    const V=estilo(nash(Math.min(20,SV),Math.max(1,bA),0),h.es),pg=Math.min(SV,S)-post(bE),pot=1.5+ante-post(bA)+Math.min(SV,S);R.S=V;R.c='ca';R.eq=equidade(h.eus,[],[V]);R.pre=pg*bf/(pot+bty+pg*bf);R.ev={f:0,c:c2(R.eq*(pot+bty)-(1-R.eq)*pg*bf)};
    R.pq.unshift(`Pagar ${b1(pg)} para ganhar ${b1(pot)}${bty?' mais o bounty':''} pede ${pc(R.pre)}. Contra o all-in do ${nm[h.ag]} (${p1(pct(V))}% das mãos), ${MAOS[mao]} tem ${pc(R.eq)}.`);if(SV>20)R.nota='Com mais de 20 bb, o range de all-in dele é só uma estimativa.';if(h.fez==='a'||h.fez==='r')h={...h,fez:'c'};
    return R.ev.c>0?fim('c','Pague o all-in'):fim('f','Desista');}
  // raise (ou 3-bet em cima do seu raise)
  const V=estilo(tres?defender(bA,Math.max(1,bE)).tres:abrir(Math.max(1,bA),SV),h.es),meu=tres?Math.min(2.2,S):post(bE),pot=1.5+ante-post(bA)-(tres?post(bE):0)+vb+(tres?meu:0),pg=Math.max(0,Math.min(vb,S)-meu);R.S=V;R.c='cr';
  R.eq=equidade(h.eus,[],[V]);const fora=tres?bA>bE?false:true:bE<=1,rz=(bE===0?.88:fora?.8:.92)*(MAOS[mao][2]==='o'?.93:1),q=R.eq*rz,bc=1+(bf-1)*Math.min(1,pg/S*2);R.pre=pg*bc/(pot+pg*bc);
  R.pq.unshift(`O ${nm[h.ag]} ${tres?'dá 3-bet':'abre'} com cerca de ${p1(pct(V))}% das mãos. Contra isso, ${MAOS[mao]} tem ${pc(R.eq)}; pagar ${b1(pg)} pede ${pc(R.pre)}.`);
  const d=tres?null:defender(bE,Math.max(1,bA));
  if(ef>30){
    if(tres){const v4=['AA','KK','QQ','AKs','AKo'].includes(MAOS[mao]);R.nota='Stack fundo: a recomendação usa a chance da mão e o preço, sem conta de EV.';return v4?fim('r','Aumente de novo (4-bet)'):fim(q>=R.pre+.04?'c':'f',q>=R.pre+.04?'Pague':'Desista');}
    const x=d.tres.has(mao)?'r':d.paga.has(mao)?'c':'f';R.pq.push(`No nosso range de defesa do ${nm[h.eu]}, ${MAOS[mao]} ${{r:'vai de 3-bet',c:'paga',f:'é fold'}[x]}.`);R.nota='Referência aproximada, montada à mão, não saiu de um solver.';return fim(x,{r:'Dê 3-bet',c:'Pague',f:'Desista'}[x]);}
  const t=ef<=12?30:ef<=20?20:14,meuR=new Set([...topo(tres?t*.7:t),...(d?d.tres:[])]),ris=ef-meu,cai=Math.max(0,ef-vb),op=cai*bf/(pot+ris+cai*bf);
  const mortas=new Set(h.eus);let tot=0,pag=new Set(),np=0;for(const i of V){const L=COMBOS[i].filter(c=>!mortas.has(c[0])&&!mortas.has(c[1]));if(!L.length)continue;tot+=L.length;if((equidade(L[0],[],[meuR],500)??0)>=op){pag.add(i);np+=L.length;}}
  const fo=tot?1-np/tot:0,e=pag.size?equidade(h.eus,[],[pag])??0:0;
  R.ev={f:0,c:c2(q*pot-(1-q)*pg*bc),a:c2(fo*pot+(1-fo)*(e*(pot+cai+bty)-(1-e)*ris*bf))};if(ef<=12)delete R.ev.c;
  R.pq.push(`Se você for all-in, ele desiste perto de ${pc(fo)} das vezes. Quando paga, você tem ${pc(e)}.`);if(ef<=12)R.pq.push('Com até 12 bb, só pagar gasta fichas demais: é all-in ou fold.');
  R.nota='EV estimado: supõe como ele paga o all-in e quanto a sua mão rende depois do flop.';
  let m=Object.entries(R.ev).sort((x,y)=>y[1]-x[1])[0][0];if(ef>15){R.folga=1;if(m==='a'&&d?.paga.has(mao)&&R.ev.c>0&&R.ev.a-R.ev.c<=1.2){m='c';R.pq.push('Pagar e ir all-in ficam próximos aqui; pagar arrisca menos.');}}return fim(m,{f:'Desista',c:'Pague',a:'All-in'}[m]);
}
function maos(){
  const nm=NOMES[H.tam],bb=num(H.bb),st=num(H.st),bd=H.mesa.filter(c=>c!=null).length,fs=faseDe(num(H.re),num(H.pg)),re=()=>{HR=null;HS=false;maos();};
  for(const e in CAMPOS)if(document.activeElement!==$(e))$(e).value=H[CAMPOS[e]];
  chips($('hTp'),[['Normal','Normal'],['Bounty','Bounty'],['Mystery','Mystery']],H.tp,v=>{H.tp=v;re();});$('hBty').hidden=H.tp==='Normal';
  chips($('hTam'),[[2,'2'],[3,'3'],[6,'6'],[8,'8'],[9,'9']],H.tam,v=>{const o=nm,n=NOMES[+v],m=i=>i==null?null:n.indexOf(o[i])<0?null:n.indexOf(o[i]);H.eu=m(H.eu);H.ag=m(H.ag);H.tam=+v;re();});
  $('hInfo').textContent=(bb>0&&st>0?`Você tem ${p1(st/bb)} bb. `:'')+(fs?fs[0]+(num(H.re)>num(H.pg)?`: faltam ${num(H.re)-num(H.pg)} para o ITM.`:'.'):'');
  $('hEus').innerHTML=H.eus.map((c,k)=>slot(c,k)).join('');$('hBd').innerHTML=H.mesa.map((c,k)=>slot(c,k+2)).join('');
  chips($('hMp'),nm.map((n,i)=>[i,n]),H.eu,v=>{H.eu=+v;if(H.ag===H.eu)H.ag=null;re();});
  chips($('hAc'),[['nada','Ninguém entrou'],['limp','Deu limp'],['raise','Abriu raise'],['tres','Deu 3-bet no meu raise'],['allin','Foi all-in']],H.ac,v=>{H.ac=v;if(H.ag!=null&&H.eu!=null&&((v==='raise'&&H.ag>H.eu)||(v==='tres'&&H.ag<H.eu)))H.ag=null;re();});
  $('hAgB').hidden=H.ac==='nada'&&bd<3;chips($('hAg'),nm.map((n,i)=>[i,n,i===H.eu||(H.eu!=null&&((['raise','limp','allin'].includes(H.ac)&&i>H.eu)||(H.ac==='tres'&&i<H.eu)))]),H.ag,v=>{H.ag=+v;re();});
  chips($('hEs'),[['tight','Tight'],['padrao','Padrão'],['loose','Solto']],H.es,v=>{H.es=v;re();});$('hSzB').hidden=!['raise','tres'].includes(H.ac);$('hPos').hidden=bd<3;
  const pos=bd>=3,AC=ACS.filter(([k])=>pos?(num(H.ap)>0?'fcra':'kba').includes(k):H.ac==='nada'||H.ac==='limp'?(H.eu===H.tam-1?'kra':'fcra').includes(k):H.ac==='allin'?'fc'.includes(k):'fcra'.includes(k));if(H.fez&&!AC.some(([k])=>k===H.fez))H.fez='';chips($('hFez'),AC,H.fez,v=>{H.fez=v;re();});
  const F=falta();$('hVer').disabled=!!F.length;$('hFal').textContent=F.length?'Falta: '+F.join(', ')+'.':'';
  veredito();listaMaos();
}
function veredito(){
  const el=$('hOut');if(!HR){el.innerHTML='<div class="hvz"><img src="ficha.png" alt="" width="110" height="110"><h3>O que você deveria ter feito?</h3><p>Preencha a mão ao lado, diga o que você fez e veja a análise.</p></div>';return;}
  if(HR.erro){el.innerHTML=`<p class="erro">${esc(HR.erro)}</p>`;return;}
  const r=HR,E=Object.entries(r.ev),mx=Math.max(.5,...E.map(([,v])=>Math.abs(v)));
  el.innerHTML=`<div class="hv ${r.ok?'':'ruim'}"><span>${r.ok?'Você acertou':'Dava para fazer melhor'}</span><h2>${esc(r.txt)}</h2><p>Você escolheu ${NAC[H.fez]}${r.custo>.15?`, que custou cerca de ${p1(r.custo)} bb${num(H.bb)>0?` (${Math.round(r.custo*num(H.bb)).toLocaleString('pt-BR')} fichas)`:''}`:''}.</p></div>
  ${r.eq!=null?`<div class="nums" style="margin:16px 0"><div><b>${Math.round(r.eq*100)}%</b>sua chance</div>${r.pre!=null?`<div><b>${Math.round(r.pre*100)}%</b>precisava para pagar</div>`:''}</div>`:''}
  ${E.length>1?`<h3>Quanto rende cada opção</h3><div class="brs" style="--c:78px">${E.sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="br hb"><span>${{f:'Fold',c:'Pagar',a:'All-in',r:'Aumentar'}[k]}</span><i><i style="${v>=0?'left:50%':'right:50%'};width:${Math.abs(v)/mx*50}%;background:var(--${v>=0?'ganha':'perde'})"></i><u style="left:50%"></u></i><b class="${cor(v)}">${v>0?'+':v<0?'−':''}${p1(Math.abs(v))}</b></div>`).join('')}</div><p class="mudo" style="margin-top:6px">Em big blinds, comparado com foldar.</p>`:''}
  <h3 style="margin-top:18px">Por quê</h3><ul class="pqs">${r.pq.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>${r.nota?`<p class="mudo">${esc(r.nota)}</p>`:''}
  ${r.S?`<details><summary>${H.ac==='nada'||H.ac==='limp'?'Ver o range recomendado':'Ver o range dele'}</summary><div class="gr" style="margin-top:10px">${gradeHTML(r.S,r.c,null,maoDe(...H.eus))}</div></details>`:''}
  <div class="ch" style="margin-top:18px"><button class="bt ouro" type="button" id="hSalva"${HS?' disabled':''}>${HS?'Mão salva':'Salvar nas minhas mãos'}</button><button class="bt" type="button" id="hNova">Revisar outra mão</button></div><p class="erro" id="hErr" role="alert"></p>`;
  $('hNova').onclick=()=>{const k={};for(const c of CTX)k[c]=H[c];H={...R0,...k,eus:[null,null],mesa:[null,null,null,null,null]};HR=null;HS=false;maos();$('maos').scrollIntoView();};
  $('hSalva').onclick=async()=>{const b=$('hSalva');b.disabled=true;try{const q=E_q();if(!q)throw new Error('Escolha seu perfil primeiro.');await grava('maos',novoId(),{...H,d:hoje(),q,ts:Date.now(),best:HR.best,txt:HR.txt,ok:!!HR.ok,cu:HR.custo??null});HS=true;maos();}catch(x){$('hErr').textContent=x.message;b.disabled=false;}};
}
const E_q=()=>E.q;
const minhas=()=>D.maos.filter(m=>m.q===E.q).sort((a,b)=>(b.ts||0)-(a.ts||0));
function listaMaos(){
  const L=minhas(),er=L.filter(m=>!m.ok),V=HF==='erros'?er:L,cu=c2(er.reduce((a,m)=>a+(m.cu||0),0)),pp={};for(const m of er){const k=(NOMES[m.tam]||[])[m.eu]||'?';pp[k]=(pp[k]||0)+1;}const pior=Object.entries(pp).sort((a,b)=>b[1]-a[1])[0];
  $('hSum').innerHTML=L.length?`<div><b>${L.length}</b>${L.length===1?'mão revisada':'mãos revisadas'}</div><div><b>${Math.round((L.length-er.length)/L.length*100)}%</b>de acerto</div><div><b>${p1(cu)} bb</b>perdidos em erros</div>${pior?`<div><b>${esc(pior[0])}</b>posição com mais erros</div>`:''}`:'';
  chips($('hFi'),[['todas',`Todas (${L.length})`],['erros',`Erros (${er.length})`]],HF,v=>{HF=v;listaMaos();});
  $('hLs').innerHTML=V.length?V.slice(0,100).map(m=>{const nm=NOMES[m.tam]||[];return `<div class="hl"><button type="button" data-ab="${esc(m.id)}"><span class="lin">${m.eus.map(c=>cartaHTML(c)).join('')}</span><span><strong>${esc(nm[m.eu]||'')}${m.ag!=null?' contra '+esc(nm[m.ag]||''):''}</strong><small>${esc(m.tn||'Torneio')}, ${dt(m.d).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}. Você: ${NAC[m.fez]||''}. Melhor: ${esc((m.txt||'').toLowerCase())}</small></span><b class="${m.ok?'pos':'neg'}">${m.ok?'Certo':m.cu>.15?'−'+p1(m.cu)+' bb':'Errado'}</b></button><button type="button" class="bt" data-ap="${esc(m.id)}" aria-label="Apagar mão">Apagar</button></div>`;}).join(''):`<p class="mudo">${L.length?'Nenhum erro salvo.':'As mãos que você salvar aparecem aqui. Só você vê as suas.'}</p>`;
}
$('hLs').onclick=async e=>{const a=e.target.closest('[data-ab]'),x=e.target.closest('[data-ap]');
  if(a){const m=D.maos.find(y=>y.id===a.dataset.ab);H={...R0};for(const k in R0)if(m[k]!==undefined)H[k]=m[k];H.eus=[...m.eus];H.mesa=[...m.mesa];HR=analisa(H);HS=true;maos();$('hOut').scrollIntoView({block:'center'});}
  if(x){if(x.textContent==='Apagar'){x.textContent='Apagar mesmo?';return;}try{await grava('maos',x.dataset.ap,null);}catch(y){avisa(y.message);}}};
for(const e in CAMPOS)$(e).oninput=ev=>{H[CAMPOS[e]]=['hTn','hO','hNv','hBi','hBv'].includes(e)?ev.target.value:ev.target.value.replace(/\.(?=\d{3}(\D|$))/g,'');HR=null;HS=false;if(e==='hAp')H.fez='';try{localStorage.setItem('ft_ctx',JSON.stringify(Object.fromEntries(CTX.map(k=>[k,H[k]]))));}catch(x){}maos();};
$('hVer').onclick=()=>{for(const e in CAMPOS)if(!['hTn','hO','hNv'].includes(e)&&isNaN(num(H[CAMPOS[e]]))){$('hFal').textContent='Confira os números: use só algarismos.';return;}HR=analisa(H);HS=false;maos();$('hOut').scrollIntoView({block:'nearest'});};
$('hEus').onclick=$('hBd').onclick=e=>{const c=e.target.closest('[data-c]');if(!c)return;BA=H;slotAt=+c.dataset.c;baralho();$('dCartas').showModal();};

// vídeo da sessão: aberto direto do aparelho, nada é enviado
let vUrl=null,vMs=[];
const vTempo=s=>{s=Math.floor(s);const m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return s>=3600?Math.floor(s/3600)+':'+String(m).padStart(2,'0')+':'+x:m+':'+x;};
const vMarcas=()=>{$('vL').innerHTML=vMs.map(t=>`<button type="button" data-t="${t}">Mão em ${vTempo(t)}</button>`).join('');};
$('vF').onchange=e=>{const f=e.target.files[0];if(!f)return;if(vUrl)URL.revokeObjectURL(vUrl);vUrl=URL.createObjectURL(f);vMs=[];vMarcas();$('vV').src=vUrl;$('vB').hidden=false;$('vT').textContent=f.name;};
$('vV').onerror=()=>{if(vUrl)$('vT').textContent='Este navegador não abre esse formato. Grave em MP4 e tente de novo.';};
$('vB').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=$('vV');if(b.dataset.p)v.currentTime=Math.max(0,v.currentTime+ +b.dataset.p);else if(b.dataset.t){v.currentTime=+b.dataset.t;v.pause();}else if(b.id==='vM'){v.pause();const t=Math.floor(v.currentTime);if(!vMs.includes(t))vMs.push(t);vMs.sort((x,y)=>x-y);vMarcas();if(!H.o){H.o='Vídeo em '+vTempo(t);maos();}}};

// ================= NAVEGAÇÃO =================
const TELAS={perfil,mesa,treino,maos,grade,banca,carreiras,premios};let tela='mesa';
function desenha(){topoEu();TELAS[tela]();}
function vai(){const h=location.hash.slice(1);tela=TELAS[h]?h:'perfil';for(const s of document.querySelectorAll('.tela'))s.hidden=s.id!==tela;for(const a of document.querySelectorAll('nav a,.meu'))a.hash.slice(1)===tela?(a.setAttribute('aria-current','page'),a.scrollIntoView({inline:'center',block:'nearest'})):a.removeAttribute('aria-current');desenha();scrollTo(0,0);}
addEventListener('hashchange',vai);
const inicio=d=>{if(d?.M)Object.assign(M,d.M);nova();vai();olho.observe(document.querySelector('main'));conecta();
  if(d?.dlg){abre(d.F.k,null);Object.assign(F,d.F);quem();if(d.F.k==='jogo')chipsJogo();for(const k in d.v)if($(k))$(k).value=d.v[k];previa();}};
const hot=window.claude?.hot;
hot?.snapshot?.(()=>{const g=Object.values(DLG).map($).find(x=>x.open),v={};g?.querySelectorAll('input:not([type=file]),textarea').forEach(e=>v[e.id]=e.value);return {M:{...M,filtro:null},dlg:!!g,F:{...F},v};});
hot?.ready?hot.ready(inicio):inicio(hot?.data??{});
}
