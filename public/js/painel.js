import {cat,salvar,restaurar,validar,slug} from './store.js';
import {esc} from './ui.js';
export function painel(el){
 let atual=null,q='';
 const commit=d=>{salvar(d);desenhar()};
 const campo=(n,r,t='text',x='')=>`<label>${r}<input name="${n}" type="${t}" value="${esc(atual?.[n])}" ${x}></label>`;
 function desenhar(){
  el.innerHTML=`<div class="painel"><h1>Painel</h1>
  <p class="aviso">Sem servidor e sem login seguro: as alterações valem só neste navegador. Para publicar a todos, exporte o JSON, substitua <code>public/data/catalogo.json</code> no GitHub e aguarde a Vercel. Rascunhos também vão no arquivo, que é público.</p>
  <p class="acoes"><button class="btn" id="exp">Exportar backup</button><label class="btn sec">Importar JSON<input id="imp" type="file" accept=".json" hidden></label><button class="btn sec" id="rest">Descartar alterações locais</button></p>
  <div class="cols"><form><h2>${atual?'Editar filme':'Novo filme'}</h2>
  ${campo('titulo','Nome do filme','text','required')}${campo('video','Link do vídeo (MP4 ou HLS)','url','required')}${campo('capa','Link da capa (2:3)','url')}${campo('banner','Link do banner (16:9)','url')}
  <label>Sinopse<textarea name="sinopse" rows="3" required>${esc(atual?.sinopse)}</textarea></label>
  ${campo('ano','Ano','number','required')}<label>Gênero<select name="genero">${cat.categorias.map(c=>`<option ${c===atual?.genero?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
  ${campo('duracao','Duração (min)','number','required min="1"')}<label>Classificação<select name="classificacao">${['L','10','12','14','16','18'].map(c=>`<option ${c===atual?.classificacao?'selected':''}>${c}</option>`).join('')}</select></label>
  ${campo('ordem','Posição nos destaques (menor vem antes)','number')}
  <label class="chk"><input type="checkbox" name="destaque" ${atual?.destaque?'checked':''}>Destaque na página inicial</label><label class="chk"><input type="checkbox" name="publicado" ${atual?.publicado??true?'checked':''}>Publicado</label>
  <button class="btn">Salvar filme</button> ${atual?'<button type="button" class="btn sec" id="canc">Cancelar</button>':''}</form>
  <div><h2>Filmes</h2><input id="busca" type="search" placeholder="Pesquisar cadastrados" aria-label="Pesquisar cadastrados" value="${esc(q)}"><ul id="itens"></ul>
  <h2>Categorias</h2><ul>${cat.categorias.map(c=>`<li><span>${esc(c)}</span><button data-rc="${esc(c)}">Excluir</button></li>`).join('')}</ul><form id="nc"><input name="c" placeholder="Nova categoria" aria-label="Nova categoria" required><button class="btn sec">Criar categoria</button></form></div></div></div>`;
  const $=s=>el.querySelector(s);
  const itens=()=>$('#itens').innerHTML=cat.filmes.filter(f=>slug(f.titulo).includes(slug(q))).map(f=>`<li><span>${esc(f.titulo)}<small>${f.publicado?'Publicado':'Rascunho'}${f.destaque?', em destaque':''}</small></span><button data-e="${f.slug}">Editar</button><button data-p="${f.slug}">${f.publicado?'Despublicar':'Publicar'}</button><button data-x="${f.slug}">Excluir</button></li>`).join('')||'<li>Nenhum filme encontrado.</li>';
  itens();
  $('#busca').oninput=e=>{q=e.target.value;itens()};
  $('form').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));
   let s=atual?.slug||slug(d.titulo)||'filme';while(!atual&&cat.filmes.some(f=>f.slug===s))s+='-2';
   const f={...d,slug:s,ano:+d.ano,duracao:+d.duracao,ordem:+d.ordem||0,destaque:!!d.destaque,publicado:!!d.publicado};
   const filmes=atual?cat.filmes.map(x=>x.slug===s?f:x):[...cat.filmes,f];atual=null;commit({...cat,filmes})};
  $('#nc').onsubmit=e=>{e.preventDefault();const c=e.target.c.value.trim();if(c&&!cat.categorias.includes(c))commit({...cat,categorias:[...cat.categorias,c]})};
  $('#canc')&&($('#canc').onclick=()=>{atual=null;desenhar()});
  $('.painel').onclick=e=>{const {e:ed,p,x,rc}=e.target.dataset;
   if(ed){atual=cat.filmes.find(f=>f.slug===ed);desenhar();scrollTo(0,0)}
   if(p)commit({...cat,filmes:cat.filmes.map(f=>f.slug===p?{...f,publicado:!f.publicado}:f)});
   if(x&&confirm('Excluir este filme?'))commit({...cat,filmes:cat.filmes.filter(f=>f.slug!==x)});
   if(rc){if(cat.filmes.some(f=>f.genero===rc))alert('Há filmes nesta categoria. Mude o gênero deles antes.');else commit({...cat,categorias:cat.categorias.filter(c=>c!==rc)})}};
  $('#exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(cat,null,1)],{type:'application/json'}));a.download='catalogo.json';a.click()};
  $('#imp').onchange=async e=>{try{const d=validar(JSON.parse(await e.target.files[0].text()));if(confirm('Substituir o catálogo deste navegador?'))commit(d)}catch(x){alert('Importação falhou. '+x.message)}};
  $('#rest').onclick=()=>confirm('Voltar ao catálogo publicado? Exporte antes se precisar.')&&restaurar();
 }
 desenhar()}
