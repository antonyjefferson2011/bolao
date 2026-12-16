const K='af:catalogo';
const ler=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const gravar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{alert('Não foi possível salvar: armazenamento cheio ou bloqueado.');return false}};
export let cat;
export const slug=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function validar(d){
 if(!Array.isArray(d?.filmes)||!Array.isArray(d?.categorias))throw Error('Arquivo não é um catálogo AINDENTU.');
 if(!d.filmes.every(f=>f&&typeof f.titulo==='string'&&/^[a-z0-9-]+$/.test(f.slug)))throw Error('Há filmes sem nome ou com endereço inválido.');
 return d}
export async function iniciar(){cat=ler(K)||await (await fetch('/data/catalogo.json')).json()}
export const salvar=d=>{if(gravar(K,d))cat=d};
export const restaurar=()=>{localStorage.removeItem(K);location.reload()};
export const publicados=()=>cat.filmes.filter(f=>f.publicado).sort((a,b)=>a.ordem-b.ordem);
export const lista=()=>ler('af:lista',[]);
export const alternar=s=>gravar('af:lista',lista().includes(s)?lista().filter(x=>x!==s):[s,...lista()]);
export const historico=()=>ler('af:hist',{});
export const marcar=(s,t,d)=>gravar('af:hist',{...historico(),[s]:{t,d,em:Date.now()}});
export const limpar=()=>gravar('af:hist',{});
