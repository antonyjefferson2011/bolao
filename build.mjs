import fs from 'node:fs';
const host=process.env.SITE_URL||(process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'http://localhost:3000');
const site=host.replace(/\/$/,'');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
fs.rmSync('dist',{recursive:true,force:true});fs.cpSync('public','dist',{recursive:true});
const tpl=fs.readFileSync('dist/index.html','utf8');
const page=(path,title,desc,img,type)=>tpl.replace(/<!--og-->[\s\S]*<!--\/og-->/,
`<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:site_name" content="AINDENTU FILMS"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="${type}"><meta property="og:url" content="${esc(site+path)}"><meta property="og:image" content="${esc(new URL(img||'/icons/og.png',site).href)}"><meta name="twitter:card" content="summary_large_image">`);
fs.writeFileSync('dist/index.html',page('/','AINDENTU FILMS','O cinema no seu ritmo.','','website'));
for(const f of JSON.parse(fs.readFileSync('public/data/catalogo.json')).filmes.filter(f=>f.publicado&&/^[a-z0-9-]+$/.test(f.slug))){
 fs.mkdirSync('dist/filme/'+f.slug,{recursive:true});
 fs.writeFileSync(`dist/filme/${f.slug}/index.html`,page('/filme/'+f.slug,f.titulo+' | AINDENTU FILMS',f.sinopse,f.banner||f.capa,'video.movie'));
}
