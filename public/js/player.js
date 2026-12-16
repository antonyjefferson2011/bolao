import {historico,marcar} from './store.js';
const hlsLib=()=>window.Hls?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
export function player(el,f){
 el.innerHTML='<video controls playsinline preload="metadata"></video><p role="status"></p>';
 const v=el.firstChild,msg=el.lastChild,erro=()=>msg.textContent='Não foi possível reproduzir. Verifique o link e se o servidor do vídeo permite acesso (CORS).';
 let hls,ultimo=0;
 v.onerror=erro;
 v.onloadedmetadata=()=>{const h=historico()[f.slug];if(h&&h.t<h.d*.95)v.currentTime=h.t};
 const guardar=()=>{if(v.currentTime>1&&isFinite(v.duration))marcar(f.slug,v.currentTime,v.duration)};
 v.ontimeupdate=()=>{if(Date.now()-ultimo>5000){ultimo=Date.now();guardar()}};v.onpause=guardar;
 const tocar=()=>v.play().catch(()=>{});
 if(!/^https?:\/\//.test(f.video))erro();
 else if(/\.m3u8($|\?)/i.test(f.video)&&!v.canPlayType('application/vnd.apple.mpegurl'))hlsLib().then(()=>{if(!el.isConnected)return;hls=new Hls();hls.on(Hls.Events.ERROR,(_,d)=>d.fatal&&erro());hls.loadSource(f.video);hls.attachMedia(v);tocar()}).catch(erro);
 else{v.src=f.video;tocar()}
 v.scrollIntoView({block:'center'});
 return ()=>{guardar();v.pause();hls?.destroy()}}
