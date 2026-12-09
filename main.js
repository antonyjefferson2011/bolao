import * as THREE from 'three';
import './style.css';

const $ = id => document.getElementById(id);
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'low-power'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b5bb);
scene.fog = new THREE.Fog(0x91b5bb, 45, 125);
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, .1, 180);
scene.add(new THREE.HemisphereLight(0xe5f5ff, 0x52604a, 2.0));
const sun = new THREE.DirectionalLight(0xffe8c7, 2.0); sun.position.set(-35, 55, 28); scene.add(sun);

const mat = (c, rough=1) => new THREE.MeshStandardMaterial({color:c, roughness:rough});
const M = {
 grass:mat(0x59774b), sand:mat(0xb7a47d), road:mat(0x515957), wall:mat(0x9a907b),
 roof:mat(0x454c4c), window:mat(0x527c88), dark:mat(0x293238), player:mat(0x315f79),
 skin:mat(0xc99a78), bot:mat(0x9e4537), tree:mat(0x345b3b), trunk:mat(0x59462f),
 crate:mat(0x9d593b), yellow:mat(0xd1b45d)
};
const mesh=(geo, material, parent=scene)=>{const o=new THREE.Mesh(geo,material);parent.add(o);return o};
const box=(x,y,z,sx,sy,sz,material)=>{const o=mesh(new THREE.BoxGeometry(sx,sy,sz),material);o.position.set(x,y,z);return o};

const ground=mesh(new THREE.PlaneGeometry(150,150),M.grass);ground.rotation.x=-Math.PI/2;ground.position.y=-.1;
const coast=mesh(new THREE.CylinderGeometry(69,72,2,64),M.sand);coast.position.y=-1.15;
const road1=mesh(new THREE.PlaneGeometry(7,90),M.road);road1.rotation.x=-Math.PI/2;road1.position.y=.005;
const road2=mesh(new THREE.PlaneGeometry(90,6),M.road);road2.rotation.x=-Math.PI/2;road2.position.set(0,.006,8);

function tree(x,z,s=1){
 const t=mesh(new THREE.CylinderGeometry(.13*s,.2*s,1.8*s,7),M.trunk);t.position.set(x,.9*s,z);
 const c=mesh(new THREE.ConeGeometry(1.05*s,2.7*s,7),M.tree);c.position.set(x,2.65*s,z);
}
for(let i=0;i<48;i++){const a=Math.random()*Math.PI*2,r=43+Math.random()*21;tree(Math.cos(a)*r,Math.sin(a)*r,.7+Math.random()*.55)}
function building(x,z,w,d){
 box(x,1,z,w,2,d,M.wall);box(x,2.13,z,w+.45,.3,d+.45,M.roof);
 box(x,1,z+d/2+.015,1.35,1.8,.1,M.dark);
 for(const s of [-1,1])box(x+s*w*.28,1.3,z-d/2-.02,1.2,.75,.08,M.window);
}
building(-13,-12,9,8);building(14,-17,10,8);building(-17,15,8,9);building(18,17,9,8);
for(let i=0;i<25;i++){const x=(Math.random()-.5)*62,z=(Math.random()-.5)*62;if(Math.abs(x)>8||Math.abs(z)>8)box(x,.45,z,1+Math.random()*2,1+Math.random()*1.5,1+Math.random()*2,M.wall)}

function makeCharacter(material, isPlayer=false){
 const g=new THREE.Group();
 const torso=mesh(new THREE.CapsuleGeometry(.39,.72,4,8),material,g);torso.position.y=1.22;
 const head=mesh(new THREE.SphereGeometry(.26,12,10),M.skin,g);head.position.y=2.02;
 const pack=mesh(new THREE.BoxGeometry(.5,.6,.22),M.dark,g);pack.position.set(0,1.28,.39);
 for(const x of [-.19,.19]){const leg=mesh(new THREE.CapsuleGeometry(.145,.62,3,7),M.dark,g);leg.position.set(x,.46,0)}
 if(isPlayer){const arm=mesh(new THREE.BoxGeometry(.18,.65,.18),M.skin,g);arm.position.set(.48,1.28,-.18)}
 return g;
}
const player=makeCharacter(M.player,true);player.position.set(0,0,28);
const bots=[];
function spawnBot(x,z){const b=makeCharacter(M.bot);b.position.set(x,0,z);b.userData={hp:100,phase:Math.random()*7,alive:true};scene.add(b);bots.push(b)}
for(let i=0;i<6;i++){const a=i*Math.PI/3,r=13+Math.random()*10;spawnBot(Math.cos(a)*r,Math.sin(a)*r+2)}

const drop=new THREE.Group();drop.position.set(10,0,-4);scene.add(drop);
const boxDrop=mesh(new THREE.BoxGeometry(1.5,1.15,1.5),M.crate,drop);boxDrop.position.y=.58;
const dropTop=mesh(new THREE.BoxGeometry(1.56,.13,1.56),M.yellow,drop);dropTop.position.y=1.2;
const smoke=mesh(new THREE.CylinderGeometry(.35,.55,4.6,8,1,true),new THREE.MeshBasicMaterial({color:0xe6e8e2,transparent:true,opacity:.13,side:THREE.DoubleSide}),drop);smoke.position.y=3.6;

const ring=mesh(new THREE.TorusGeometry(28,.12,6,100),new THREE.MeshBasicMaterial({color:0x69d7e2}));ring.rotation.x=Math.PI/2;ring.position.y=.08;
let yaw=0,pitch=-.12,health=100,kills=0,started=false,elapsed=0,moveX=0,moveY=0,jumpV=0,onGround=true,running=false;
const ray=new THREE.Raycaster();
function showToast(s){const t=$('toast');t.textContent=s;t.style.opacity=1;clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.style.opacity=0,1100)}
function fire(){
 if(!started)return;
 ray.setFromCamera(new THREE.Vector2(0,0),camera);
 const hits=ray.intersectObjects(bots.flatMap(b=>b.children),true);
 if(!hits.length){showToast('DISPARO');return}
 let target=hits[0].object;while(target.parent&&!bots.includes(target.parent))target=target.parent;
 const b=target.parent;
 if(b&&bots.includes(b)){b.userData.hp-=50;showToast('ALVO ATINGIDO');if(b.userData.hp<=0){scene.remove(b);bots.splice(bots.indexOf(b),1);kills++;$('kills').textContent='ABATES '+String(kills).padStart(2,'0');if(!bots.length)finish()}}
}
function finish(){started=false;$('resultText').textContent=`Alvos eliminados: ${kills} de 6. Este foi um treino local.`;$('result').classList.remove('hidden');$('hud').classList.add('hidden')}
function updateHUD(){$('healthNum').textContent=health;$('healthBar').style.width=health+'%';$('alive').textContent='ALVOS '+String(bots.length).padStart(2,'0')}
function update(dt){
 if(!started)return;
 elapsed+=dt;
 const ix=moveX+(keys.KeyD?1:0)-(keys.KeyA?1:0), iz=moveY+(keys.KeyS?1:0)-(keys.KeyW?1:0);
 const len=Math.hypot(ix,iz), nx=len>1?ix/len:ix, nz=len>1?iz/len:iz, speed=running?8.2:5;
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 player.position.addScaledVector(forward,-nz*speed*dt);player.position.addScaledVector(right,nx*speed*dt);
 player.position.x=THREE.MathUtils.clamp(player.position.x,-62,62);player.position.z=THREE.MathUtils.clamp(player.position.z,-62,62);
 if(len>.1)player.rotation.y=yaw;
 jumpV-=18*dt;player.position.y+=jumpV*dt;if(player.position.y<=0){player.position.y=0;jumpV=0;onGround=true}
 const offset=new THREE.Vector3(Math.sin(yaw)*5.2,2.65+pitch*2,Math.cos(yaw)*5.2);
 camera.position.copy(player.position).add(offset);camera.lookAt(player.position.x,player.position.y+1.35,player.position.z);
 for(const b of bots){const d=b.position.distanceTo(player.position);if(d<24){const dir=player.position.clone().sub(b.position);dir.y=0;dir.normalize();b.position.addScaledVector(dir,dt*.75);b.rotation.y=Math.atan2(dir.x,dir.z)}else{b.userData.phase+=dt;b.position.x+=Math.sin(b.userData.phase)*dt*.35;b.position.z+=Math.cos(b.userData.phase)*dt*.35}}
 const radius=Math.max(11,28-elapsed*.10);ring.scale.setScalar(radius/28);
 if(player.position.distanceTo(drop.position)<3.2)showToast('CAIXA DE SUPRIMENTOS');
 updateHUD();
}
const keys={};
addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'&&onGround){jumpV=7;onGround=false}if(e.code==='ShiftLeft')running=true;if(e.code==='KeyF')fire()});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ShiftLeft')running=false});

const stick=$('joystick'),nub=$('stickNub');let stickPointer=null;
function stickMove(e){const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy,l=Math.hypot(dx,dy),max=43;if(l>max){dx=dx/l*max;dy=dy/l*max}moveX=dx/max;moveY=dy/max;nub.style.transform=`translate(${dx}px,${dy}px)`}
stick.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)stickMove(e)});
function releaseStick(){stickPointer=null;moveX=0;moveY=0;nub.style.transform='translate(0,0)'}
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);
let lookPointer=null,lastX=0,lastY=0;
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){lookPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;return}if(e.clientX>innerWidth*.38){lookPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)}});
canvas.addEventListener('pointermove',e=>{if(e.pointerId===lookPointer){yaw-=(e.clientX-lastX)*.006;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lastY)*.004,-.7,.35);lastX=e.clientX;lastY=e.clientY}});
canvas.addEventListener('pointerup',e=>{if(e.pointerId===lookPointer)lookPointer=null});
$('fireBtn').addEventListener('pointerdown',e=>{e.preventDefault();fire()});
$('jumpBtn').addEventListener('pointerdown',e=>{e.preventDefault();if(onGround){jumpV=7;onGround=false}});
$('sprintBtn').addEventListener('pointerdown',()=>running=true);$('sprintBtn').addEventListener('pointerup',()=>running=false);$('sprintBtn').addEventListener('pointercancel',()=>running=false);

function start(){started=true;elapsed=0;kills=0;health=100;player.position.set(0,0,28);for(const b of [...bots])scene.remove(b);bots.length=0;for(let i=0;i<6;i++){const a=i*Math.PI/3,r=13+Math.random()*10;spawnBot(Math.cos(a)*r,Math.sin(a)*r+2)}$('kills').textContent='ABATES 00';$('result').classList.add('hidden');$('menu').classList.add('hidden');$('hud').classList.remove('hidden');updateHUD()}
$('playBtn').onclick=start;$('againBtn').onclick=start;$('menuBtn').onclick=()=>{$('result').classList.add('hidden');$('menu').classList.remove('hidden')};
$('backBtn').onclick=()=>{started=false;$('hud').classList.add('hidden');$('menu').classList.remove('hidden')};

let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.04);last=now;update(dt);renderer.render(scene,camera)}requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
$('progressBar').style.width='100%';$('loadingText').textContent='Campo pronto';setTimeout(()=>$('loading').classList.add('hidden'),500);
