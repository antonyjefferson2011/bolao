import {iniciar,cat,publicados,lista,alternar,historico,limpar,slug} from './store.js';
import {esc,marca,arte,quebrada,card,fileira,botaoLista} from './ui.js';
const app=document.querySelector('#app');let parar;
const links=[['/','Início'],['/catalogo','Catálogo'],['/minha-lista','Minha lista'],['/historico','Histórico']];
document.querySelector('#topo').innerHTML=`<a class="logo" href="/">${marca}<b>AINDENTU</b> FILMS</a><nav>${links.map(([h,t])=>`<a href="${h}">${t}</a>`).join('')}</nav><form role="search"><input type="search" name="q" placeholder="Buscar filmes" aria-label="Buscar filmes"></form>`;
document.querySelector('#abas').innerHTML=links.map(([h,t])=>`<a href="${h}">${t}</a>`).join('');
const grade=(t,fs,vazio)=>`<div class="pagina"><h1>${t}</h1>${fs.length?`<div class="grade">${fs.map(card).join('')}</div>`:`<p>${vazio}</p><a class="btn" href="/catalogo">Ver catálogo</a>`}</div>`;
const hero=(f,h1)=>`<div class="hero"><img src="${arte(f,'banner')}" alt="" ${quebrada(f)}><div><${h1}>${esc(f.titulo)}</${h1}><p class="meta"><span>${esc(f.ano)}</span><span>${esc(f.genero)}</span><span>${esc(f.duracao)} min</span><span class="idade">${esc(f.classificacao)}</span></p><p>${esc(f.sinopse)}</p><p class="acoes"><a class="btn" href="/filme/${f.slug}?assistir">Assistir</a>${botaoLista(f)}</p></div></div>`;
const achar=s=>publicados().find(f=>f.slug===s);
async function render(){
 parar?.();parar=null;
 const p=location.pathname.replace(/\/$/,'')||'/',q=new URLSearchParams(location.search),fs=publicados();
 document.title='AINDENTU FILMS';
 document.body.classList.toggle('adm',p==='/painel');
 document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')===p));
 if(p==='/'){
  const h=historico(),d=fs.find(f=>f.destaque)||fs[0];
  app.innerHTML=d?hero(d,'h1')+fileira('Continuar assistindo',fs.filter(f=>h[f.slug]&&h[f.slug].t<h[f.slug].d*.95).sort((a,b)=>h[b.slug].em-h[a.slug].em))+fileira('Em destaque',fs.filter(f=>f.destaque&&f!==d))+fileira('Lançamentos',[...fs].sort((a,b)=>b.ano-a.ano).slice(0,12))+fileira('Populares na curadoria',fs.slice(0,12))+fileira('Minha lista',fs.filter(f=>lista().includes(f.slug)))+cat.categorias.map(c=>fileira(c,fs.filter(f=>f.genero===c))).join(''):grade('Em breve',[],'Nenhum filme publicado.');
 }else if(p==='/catalogo'){
  const t=q.get('q')||'',g=q.get('g');
  app.innerHTML=grade(t?'Resultados para “'+esc(t)+'”':'Catálogo',fs.filter(f=>(!g||f.genero===g)&&slug(f.titulo+' '+f.genero+' '+f.sinopse).includes(slug(t))),'Nenhum filme encontrado.');
  app.querySelector('h1').insertAdjacentHTML('afterend',`<p class="filtros"><a href="/catalogo">Todos</a>${cat.categorias.map(c=>`<a href="/catalogo?g=${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</p>`);
 }else if(p==='/minha-lista')app.innerHTML=grade('Minha lista',fs.filter(f=>lista().includes(f.slug)),'Sua lista está vazia. Adicione filmes para ver depois.');
 else if(p==='/historico'){
  const h=historico(),v=fs.filter(f=>h[f.slug]).sort((a,b)=>h[b.slug].em-h[a.slug].em);
  app.innerHTML=grade('Histórico',v,'Você ainda não assistiu a nenhum filme.');
  if(v.length){app.firstChild.insertAdjacentHTML('beforeend','<button class="btn sec">Limpar histórico</button>');app.querySelector('button').onclick=()=>{limpar();render()}}
 }else if(p==='/painel')(await import('./painel.js')).painel(app);
 else{
  const f=p.startsWith('/filme/')&&achar(p.slice(7));
  if(!f){app.innerHTML=grade('Página não encontrada',[],'O endereço não existe ou o filme não está publicado.');return}
  document.title=f.titulo+' | AINDENTU FILMS';
  app.innerHTML=`<div id="player"></div>${hero(f,'h1')}<div class="ficha"><img src="${arte(f)}" alt="Capa de ${esc(f.titulo)}" width="200" height="300" ${quebrada(f)}></div>${fileira('Relacionados',fs.filter(x=>x.genero===f.genero&&x!==f))}`;
  if(q.has('assistir')){const {player}=await import('./player.js');parar=player(app.querySelector('#player'),f)}
 }
}
const ir=u=>{history.pushState(null,'',u);scrollTo(0,0);render()};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-lista]');
 if(b){alternar(b.dataset.lista);const on=lista().includes(b.dataset.lista);b.textContent=on?'Remover da lista':'Adicionar à lista';b.setAttribute('aria-pressed',on);return}
 const a=e.target.closest('a[href^="/"]');
 if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();ir(a.getAttribute('href'))}});
document.querySelector('[role=search]').onsubmit=e=>{e.preventDefault();ir('/catalogo?q='+encodeURIComponent(e.target.q.value))};
addEventListener('popstate',render);
iniciar().then(render).catch(()=>app.textContent='Não foi possível carregar o catálogo. Recarregue a página.');
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');
