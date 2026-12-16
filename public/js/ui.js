import {lista,historico} from './store.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const marca='<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="currentColor"><path d="M2 7h5v14H2zM9.500 3h5v14h-5zM17 7h5v10h-5z"/></svg>';
export function arte(f,tipo='capa'){
 if(/^(https?:\/\/|\/)/.test(f[tipo]||''))return esc(f[tipo]);
 const w=tipo==='capa'?400:1600,h=tipo==='capa'?600:900,n=[...f.slug].reduce((a,c)=>a+c.charCodeAt(0),0);
 const cor=['#1f4a52','#5a2e2a','#3d3a63','#2f4a33','#66502a'][n%5];
 const t=tipo==='capa'?f.titulo.split(' ').map((p,i)=>`<text x="32" y="${380+i*48}" font-size="42" font-weight="800" font-family="Arial" fill="#ede8df">${esc(p)}</text>`).join(''):'';
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${cor}"/><circle cx="${w*.72}" cy="${h*.32}" r="${h*.22}" fill="#ede8df" opacity=".14"/><path d="M0 ${h*.7}L${w*(.2+n%4/10)} ${h*.45}L${w} ${h*.8}V${h}H0z" fill="#0c1014" opacity=".55"/>${t}</svg>`)}
export const quebrada=f=>`onerror="this.onerror=null;this.src='${arte({...f,capa:'',banner:''}).replace(/'/g,'%27')}'"`;
export const card=f=>{const h=historico()[f.slug];return `<a class="card" href="/filme/${f.slug}"><img loading="lazy" width="400" height="600" src="${arte(f)}" alt="${esc(f.titulo)}" ${quebrada(f)}>${h?.d?`<progress max="${h.d}" value="${h.t}" aria-label="Progresso"></progress>`:''}</a>`};
export const fileira=(t,fs)=>fs.length?`<section><h2>${esc(t)}</h2><div class="fila">${fs.map(card).join('')}</div></section>`:'';
export const botaoLista=f=>`<button class="btn sec" data-lista="${f.slug}" aria-pressed="${lista().includes(f.slug)}">${lista().includes(f.slug)?'Remover da lista':'Adicionar à lista'}</button>`;
