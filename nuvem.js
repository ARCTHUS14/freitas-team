// Liga o app ao banco (Supabase): login, dados ao vivo e fotos privadas. Só o site próprio usa este arquivo.
(async()=>{
const URL_='https://ifdaoztcofmsahrqzjom.supabase.co',KEY='sb_publishable_eXI9Gdaxzy6jIQWK9HXNrw_iAglbkUc';
const $=i=>document.getElementById(i),tela=$('login'),msg=t=>{$('lgM').textContent=t||'';};
if(!window.supabase){msg('Não consegui carregar o login. Confira a internet e recarregue a página.');return;}
const sb=supabase.createClient(URL_,KEY,{auth:{storageKey:'freitasteam'}});
let primeiro=false,app=false;
const modo=()=>{$('lgT').textContent=primeiro?'Primeiro acesso':'Entrar';$('lgCb').hidden=!primeiro;$('lgB').textContent=primeiro?'Criar meu acesso':'Entrar';$('lgS').autocomplete=primeiro?'new-password':'current-password';$('lgSt').textContent=primeiro?'Crie uma senha (8 caracteres ou mais)':'Senha';$('lgA').textContent=primeiro?'Já tenho senha':'Tenho um código de convite';$('lgE2').textContent=primeiro?'Já é do time e esqueceu a senha? Um código novo também serve para trocar.':'Esqueceu a senha? Peça um código novo para quem administra o time.';msg('');};
$('lgA').onclick=()=>{primeiro=!primeiro;modo();};
$('lgF').onsubmit=async e=>{e.preventDefault();const b=$('lgB'),email=$('lgE').value.trim(),senha=$('lgS').value;msg('');b.disabled=true;
  try{
    if(primeiro){const r=await fetch(URL_+'/functions/v1/ft-acesso',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({email,senha,codigo:$('lgC').value})}),j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.erro||'Não consegui criar o acesso.');}
    const {error}=await sb.auth.signInWithPassword({email,password:senha});
    if(error)throw new Error(error.status===400?'E-mail ou senha errados.':'Não consegui entrar agora. Tente de novo.');
    $('lgS').value='';await entra();
  }catch(x){msg(x.message==='Failed to fetch'?'Sem conexão com o servidor. Tente de novo.':x.message);}b.disabled=false;};
async function entra(){
  if(app)return;const {data:{session:s}}=await sb.auth.getSession();if(!s){tela.hidden=false;return;}
  const {data:m,error}=await sb.from('ft_membros').select('q,dono').eq('user_id',s.user.id).maybeSingle();
  if(error){tela.hidden=false;msg('Não consegui abrir seus dados. Confira a internet e recarregue.');return;}
  if(!m){tela.hidden=false;primeiro=true;modo();msg('Essa conta não faz parte do time. Use um código de convite.');await sb.auth.signOut({scope:'local'});return;}
  app=true;monta(m);
}
function monta(m){
  const C={},ouv={},urls={},pedindo=new Set();let carregou=false,erroCb=[];
  const snap=c=>({metadata:{fromCache:false},docs:Object.entries(C[c]||{}).map(([id,v])=>({id,exists:true,data:()=>v}))}),avisa=c=>(ouv[c]||[]).forEach(f=>f(snap(c)));
  async function carrega(){let L=[];for(let i=0;;i+=1000){const {data,error}=await sb.from('ft_docs').select('col,id,data').order('col').order('id').range(i,i+999);if(error)throw error;L=L.concat(data);if(data.length<1000)break;}
    for(const c in C)delete C[c];for(const r of L)(C[r.col]=C[r.col]||{})[r.id]=r.data;carregou=true;Object.keys(ouv).forEach(avisa);}
  const recarrega=()=>carrega().catch(()=>{if(!carregou)erroCb.forEach(f=>f());});
  sb.channel('ft').on('postgres_changes',{event:'*',schema:'public',table:'ft_docs'},p=>{const r=p.eventType==='DELETE'?p.old:p.new;if(!r?.col)return;C[r.col]=C[r.col]||{};if(p.eventType==='DELETE')delete C[r.col][r.id];else C[r.col][r.id]=r.data;avisa(r.col);}).subscribe();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&carregou)recarrega();});
  const db={collection:c=>({onSnapshot(f,e){(ouv[c]=ouv[c]||[]).push(f);if(e)erroCb.push(e);if(carregou)f(snap(c));}}),
    doc:p=>{const i=p.indexOf('/'),col=p.slice(0,i),id=p.slice(i+1);return {
      async set(v){const {error}=await sb.from('ft_docs').upsert({col,id,data:v});if(error)throw error;(C[col]=C[col]||{})[id]=JSON.parse(JSON.stringify(v));avisa(col);},
      async delete(){const {error}=await sb.from('ft_docs').delete().eq('col',col).eq('id',id);if(error)throw error;if(C[col])delete C[col][id];avisa(col);}};}};
  const F=sb.storage.from('ft-fotos');
  const assets={async upload(b){const id=crypto.randomUUID()+'.jpg',{error}=await F.upload(id,b,{contentType:'image/jpeg'});if(error)throw new Error('Confira a internet e tente de novo.');return {id};},async delete(id){await F.remove([id]);}};
  let fila=null;
  const foto=id=>{const u=urls[id];if(u&&u.ate>Date.now())return u.url;if(!pedindo.has(id)){pedindo.add(id);clearTimeout(fila);fila=setTimeout(async()=>{const L=[...pedindo],{data}=await F.createSignedUrls(L,43200);L.forEach(x=>pedindo.delete(x));for(const d of data||[])if(d.signedUrl)urls[d.path]={url:d.signedUrl,ate:Date.now()+42e6};if(data?.some(d=>d.signedUrl)){avisa('premios');avisa('jogadores');}},40);}return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';};
  window.FT={q:m.q,dono:m.dono,foto,async sair(){await sb.auth.signOut({scope:'local'});location.reload();},async convite(q){const {data,error}=await sb.rpc('ft_novo_convite',{p_q:q});if(error)throw new Error('Não consegui gerar o código.');return data;}};
  window.claude={use:async n=>n==='db'?db:n==='assets'?assets:null};
  sb.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT')location.reload();});
  tela.hidden=true;document.body.classList.remove('fora');
  const s=document.createElement('script');s.src='app.js';document.body.append(s);recarrega();
}
modo();entra();
})();
