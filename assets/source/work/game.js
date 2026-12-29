'use strict';
const $=s=>document.querySelector(s),cv=$('#game'),c=cv.getContext('2d',{alpha:false}),images={},O=media.objects,F=media.clips;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=Math.hypot,PI=Math.PI,range=n=>Array.from({length:n},(_,i)=>i);
const labels=['Tonka Land','Quarry','Snowy Mountain','Desert','Park','Castle','Skyscraper','Garage','Master Builder','Tonka City'];
const trucks=['Front Loader','Dump Truck','Bulldozer','Tow Truck','Grader','Crane','Excavator','Paint Truck','Roller','Cement Truck','Monster Truck','Big Dump Truck','Paver','Pile Driver'];
const savedKey='tc96-builder-v1',fresh=()=>({name:'Builder',won:{},jobs:{},seen:{},mute:false});
let save=fresh(),local=true;
try{save={...save,...JSON.parse(localStorage.getItem(savedKey)||'{}')}}catch{local=false}
function store(){try{localStorage.setItem(savedKey,JSON.stringify(save))}catch{local=false}}
const total=()=>Object.values(save.won).filter(Boolean).length;
let scene='map',W=640,T=0,last=0,dt=0,cam=0,site=0,J,car,selected=null,hot=[],fx=[],hint='',hintTime=0,modal='',behind,anim,clip,voice,ambient,keys={},drag=null,over=null,bookPage=0,award=1,viewKey=0,motor=null,prevScene='';
let pointer={x:-1,y:-1},clock=()=>performance.now()/1000;
const playing=new Set();
function sound(key,volume=.65,loop=false){
 if(save.mute||!media.sounds[key])return;
 const a=new Audio(media.sounds[key]);a.volume=volume;a.loop=loop;playing.add(a);a.onended=a.onpause=()=>playing.delete(a);a.play().catch(()=>playing.delete(a));return a;
}
function hush(){voice?.pause();clip=null;voice=null}
function ambience(n){
 ambient?.pause();ambient=null;
 if(n)ambient=sound('amb'+n,.17,true);
}
function speak(j){hush();if(save.mute)return;const id='10.'+j;voice=sound(id,.83);clip={id,start:clock()}}
function pop(s,time=2.5){hint=s;hintTime=T+time}
function size(){
 const w=Math.min((innerWidth-18)/W,(innerHeight-18)/536);
 Object.assign($('main').style,{width:Math.floor(W*w)+'px',height:Math.floor(536*w)+'px'});
 if(cv.width!==2*W)cv.width=2*W;
 c.setTransform(2,0,0,2,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
}
function line(x,y,u,v,col,w=1){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
function rect(x,y,w,h,col,r=0,stroke,b=1){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();if(stroke){c.lineWidth=b;c.strokeStyle=stroke;c.stroke()}
}
function grad(y,h,...colors){const g=c.createLinearGradient(0,y,0,y+h);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
function poly(p,col,s,b=1){c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill();if(s){c.lineWidth=b;c.strokeStyle=s;c.stroke()}}
function oval(x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=col;c.fill()}
const heavy='Impact, "Arial Black", sans-serif',regular='Arial, sans-serif';
function txt(s,x,y,sz=15,col='#fff',max=620,stroke='',font=heavy,align='center',sw=3){
 c.font=(font===regular?'bold ':'')+sz+'px '+font;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
 if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.strokeText(s,x,y,max)}
 c.fillStyle=col;c.fillText(s,x,y,max)
}
function tile(rec,x,y,scale=1,center=false){
 if(!rec)return;
 const [sheet,sx,sy,w,h,dx,dy]=rec;
 c.drawImage(images[sheet],sx,sy,w,h,Math.round(x*2+(center?-w:2*dx)*scale)/2,Math.round(y*2+(center?-h:2*dy)*scale)/2,w*scale,h*scale)
}
function obj(id,k=0,x,y,s=1,mid=false){
 const [cx,cy,w,h,f]=O[id];tile(f[k%f.length],x??cx,y??cy,s,mid)
}
function group(i,ids){for(const j of ids)obj(i+'.'+j)}
function preview(id,k,x,y,w,h){
 const r=O[id][4][k];tile(r,x,y,Math.min(w/r[3],h/r[4]),true)
}
function movie(id,x,y,s=1,rate=8){let a=F[id];tile(a[Math.floor(T*rate)%a.length],x,y,s,id[0]!=='4'&&id[0]!=='5')}
function bg(n,x=0){c.drawImage(images['b'+n],x,0)}
function stripes(x,y,w,h){
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();rect(x,y,w,h,'#ffcb16');
 for(let j=x-20;j<x+w+h;j+=20)poly([[j,y],[j+10,y],[j+10-h,y+h],[j-h,y+h]],'#17212b');c.restore()
}
function bolt(x,y,r=2.4){
 oval(x,y+.8,r+.65,r+.65,'#000b');oval(x,y,r,r,grad(y-r,r*2,'#fff','#92a2a9','#3f4b53'));line(x-r*.55,y+r*.55,x+r*.55,y-r*.55,'#263954',.85)
}
function hit(name,x,y,w,h,fn,info){
 hot.push({name,x,y,w,h,fn,info});return inside(x,y,w,h)
}
function inside(x,y,w,h){return pointer.x>=x&&pointer.x<x+w&&pointer.y>=y&&pointer.y<y+h}
function at(x,y){return hot.findLast(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h)}
function plate(x,y,w,h,gold=false,hover=false){
 rect(x,y+2,w,h,'#060e15',5,'#080e17',1);
 rect(x,y,w,h,gold?grad(y,h,hover?'#fff8a1':'#ffeb5c','#ffce10','#f5a117'):grad(y,h,hover?'#7697ae':'#49657e',hover?'#3e617f':'#30435c',hover?'#305073':'#1b2838'),5,'#101824',1.4);
 rect(x+1.5,y+1.5,w-3,h-3,'transparent',4,gold?'#fff29b':'#99b3bf80',1)
}
function btn(name,x,y,w,h,fn,gold=false,sz=15){
 let a=hit(name,x,y,w,h,fn);y-=a?1:0;plate(x,y,w,h,gold,a);
 if(name.startsWith('‹')||name.endsWith('›')){
  let right=name.endsWith('›'),cx=right?x+w-11:x+11,cy=y+h/2+.5,d=right?1:-1;
  poly([[cx-3*d,cy-6],[cx+4*d,cy],[cx-3*d,cy+6]],gold?'#102032':'#fff');
  txt(name.replace(/[‹›]/g,'').trim(),x+w/2-6*d,y+h/2+.6,sz,gold?'#14202c':'#fff',w-25);return
 }
 txt(name,x+w/2,y+h/2+.6,sz,gold?'#14202c':'#f9fdff',w-8,gold?'':'#172331',heavy,'center',2)
}
function sign(name,x,y,w,fn,done=false){
 const hover=hit(name,x-w/2,y-16,w,40,fn);
 y-=hover?4:0;
 poly([[x-8,y+12],[x+8,y+12],[x,y+24]],'#121921','#151c26',2);
 plate(x-w/2,y-15,w,29,true,hover);
 poly([[x-6,y+12],[x+6,y+12],[x,y+20]],'#f4a318');
 txt(name,x,y+.25,17,'#122237',w-17);
 if(done){oval(x+w/2-2,y-12,11,11,'#fff');oval(x+w/2-2,y-12,9.5,9.5,'#118149');txt('✓',x+w/2-2,y-12,14,'white',20,'',regular)}
}
function bottom(){
 rect(0,480,W,56,grad(480,56,'#5d7891','#293f57','#102033'));
 rect(0,480,W,3,'#0a131e');line(0,484,W,484,'#92a5ae');line(0,534,W,534,'#526475');
 for(let x of [6,W-6])for(let y of [489,529])bolt(x,y)
}
function util(x,y,expand){
 let a=hit(expand?'Fullscreen':save.mute?'Sound on':'Mute',x,y,37,34,()=>{
  if(expand){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>pop('Press F11 for full screen'))}
  else{save.mute=!save.mute;store();hush();ambience(scene==='map'?10:scene==='bay'?bay:['road','quarry','build'].includes(scene)?site:0);if(save.mute){for(let a of playing)a.pause();playing.clear();motor=null}else if(scene==='pages')voice=sound('page'+bookPage,.85);else if(scene==='award')voice=sound((60+award)+'.3',.82);else if(scene==='cab'&&cabState.running)motor=sound('DRIVEON1',.3,true);else sound('BTNCLIK1')}
 });
 plate(x,y,37,34,false,a);x+=18.5;y+=17;
 if(expand){for(let i of [-1,1])for(let j of [-1,1]){line(x+9*i,y+9*j,x+3*i,y+9*j,'white',2.3);line(x+9*i,y+9*j,x+9*i,y+3*j,'white',2.3)}}
 else{
 poly([[x-11,y-4],[x-7,y-4],[x-1,y-10],[x-1,y+10],[x-7,y+4],[x-11,y+4]],'white');
 if(save.mute){line(x+3,y-4,x+11,y+4,'#ffcd21',2);line(x+3,y+4,x+11,y-4,'#ffcd21',2)}
 else for(let r of [6,10]){c.beginPath();c.arc(x-1,y,r,-1,1);c.strokeStyle='#fff';c.lineWidth=2;c.stroke()}
 }
}
function point(x,y,good=false,small=false){
 c.save();c.translate(x,y+Math.sin(T*5)*3);if(small)c.scale(.76,.76);
 poly([[-6,-28],[6,-28],[6,-16],[13,-16],[0,0],[-13,-16],[-6,-16]],good?'#89ff67':grad(-28,26,'#fff779','#ffc400'),'#101821',2.3);
 line(-4,-26,4,-26,'white',1.4);c.restore()
}
function marker(x,y,r=15){
 c.beginPath();c.arc(x,y,r+Math.sin(5*T)*1.5,0,PI*2);c.fillStyle='#ffcd1a44';c.fill();c.strokeStyle='#102336';c.lineWidth=4;c.stroke();c.setLineDash([6,3]);c.strokeStyle='#ffe348';c.lineWidth=2.7;c.stroke();c.setLineDash([]);point(x,y-r-4,false,true)
}
function sparks(x,y,color='#ffd13a',n=15){
 for(let i=0;i<n;i++)fx.push({x,y,vx:Math.random()*156-78,vy:-25-Math.random()*128,t:.35+.4*Math.random(),color,r:2+Math.random()*3})
}
function dust(x,y,color='#edb979'){
 fx.push({x,y,vx:Math.random()*26-13,vy:-25,t:.5,color,r:3+Math.random()*6,puff:true})
}
function particles(){
 fx=fx.filter(p=>p.t>0);for(let p of fx){p.t-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.puff?-3*dt:300*dt;
 c.globalAlpha=clamp(p.t*(p.puff?.86:3),0,1);if(p.puff)oval(p.x,p.y,p.r+=dt*13,p.r,p.color);else rect(p.x,p.y,p.r,p.r,p.color,1)}c.globalAlpha=1
}
function setScene(s){
 viewKey++;scene=s;hot=[];fx=[];drag=null;keys={};selected=null;hintTime=0;anim=null;modal='';hush();ambience(0);motor?.pause();motor=null;
 W=s==='road'||s==='quarry'?832:640;size();last=clock()
}
function home(){
 setScene('map');site=0;ambience(10)
}
function intro(n){
 if(!save.seen[n]&&!save.mute){speak(n);save.seen[n]=true;store()}
}
function choose(i){
 if(i===9){setScene('city');site=9;intro(13);return}
 if(i===7){setScene('shop');site=7;J=save.jobs[7]??={paint:{},fixed:{}};intro(14);return}
 site=i;
 if(i===1)quarry();else if(i<=3)road();else buildSite();
 if(i<4)intro(9+i)
}
function back(){
 if(modal){modal='';return}
 if(scene==='award'){if(prevScene==='card')card();else home();return}
 if(scene==='bay'||scene==='cab'){choose(7);return}
 if(scene==='build'){choose(9);return}
 if(scene==='pages'){book();return}
 if(scene!=='map')home();else speak(20)
}
function win(i){
 save.won[i]=true;store();certificate(i,true)
}
function logo(x,y){
 c.save();c.translate(x,y);c.rotate(-.052);
 rect(-61,-18,122,42,'#111c26',5,'#111c26',4);
 rect(-61,-20,122,41,'#fff6cc',5,'#182131',2);rect(-58,-17,116,35,grad(-17,35,'#fe422b','#c70b0c'),3);
 txt('Tonka',0,1,38,'white',104,'#8d0c0e','"Cooper Black",Georgia,serif','center',1.3);
 rect(-101,19,202,32,'#07101e',4,'#07101e',3);rect(-100,18,200,30,'#ffca16',3,'#fff388',1.5);
 stripes(-100,20,16,26);stripes(84,20,16,26);txt('CONSTRUCTION',0,34,24,'#101a28',160);
 c.restore()
}
function map(){
 rect(0,0,640,480,grad(0,125,"#1696df","#65d7f8","#ffedbe"));for(let i=0;i<4;i++){let x=(T*4+i*257)%1040-190;for(let j=0;j<6;j++) oval(x+j*21,76-i*18,28,8+Math.sin(j*.77)*6,"#ffefce")}bg(10);
 for(let j of [0,1,2,3,4,5])if([1,2,3,4,5,6][j] in save.won)obj('10.'+j);
 for(let i=0;i<11;i++){let p=(T*1.45+i*.371)%1;oval(360-p*22+2*Math.sin(p*16+i),110+p*79,1.6,2.9,'#eaffff99')}
 const z=T%22;
 for(const [id,delay] of [[21,0],[22,9],[23,5],[24,14]]){let a=F['10.'+id],k=Math.floor((z-delay)*8);if(k>=0&&k<a.length)tile(a[k],0,0)}
 logo(115,32);
 const zones=[[3,83,160,150,150],[2,454,82,315,159],[9,514,193,194,162],[1,235,279,195,122],[7,407,385,180,112]];
 for(let [i,x,y,w,h]of zones)hit(labels[i],x-w/2,y-h/2,w,h,()=>choose(i));
 const cityDone=save.won[4]&&save.won[5]&&save.won[6];
 sign('DESERT',76,185,78,()=>choose(3),save.won[3]);
 sign('SNOWY MOUNTAIN',446,49,148,()=>choose(2),save.won[2]);
 sign('TONKA CITY',529,128,108,()=>choose(9),cityDone);
 sign('QUARRY',231,232,84,()=>choose(1),save.won[1]);
 sign('GARAGE',408,315,83,()=>choose(7),save.won[7]);
 obj('10.43',0,70,415,.87);sign('TIME CARD',70,356,98,card,total()===7);
 hit('Time card',30,375,84,105,card);
 if(!clip){let f=F['10.20'];tile(f[0],555,481,.89);hit('Tonka Joe',492,310,148,170,()=>save.mute?pop('Turn the sound on to hear Tonka Joe.'):speak(20))}
 bottom();
 let b=hit('Truck book',15,491,141,36,book);plate(15,491,141,35,false,b);
 preview('14.1',0,39,508,39,32);txt('TRUCK BOOK',103,510,16,'white',91);
 rect(168,492,365,34,'#0f2031',5,'#657689',1.2);
 txt(total()===7?'Master Builder! Open your time card.':'Pick a job site!',181,510,16,'#fff9da',total()===7?272:170,'',regular,'left');
 if(total()<7)for(let i=0;i<7;i++)oval(379+i*15,509,4.3,4.3,i<total()?'#ffce1a':'#415164');
 
 
 txt(total()+' / 7',506,510,16,'#ffcf1a',43);
 util(542,492,false);util(587,492,true)
}
function city(){
 bg(11);for(let [i,offset,x,y] of [[4,0,105,88],[5,4,193,349],[6,8,472,194]]){
 obj('11.'+(offset+(save.won[i]?i-4:3)),save.won[i]?1:0);
 hit(labels[i],x-94,y-90,188,168,()=>choose(i));
 sign(labels[i].toUpperCase(),x,y-30,i===6?115:80,()=>choose(i),save.won[i])
 }
 hit('Back sign',6,409,77,71,home);footer('Pick a lot to build on',home,'MAP')
}
function footer(message,fn=back,label='BACK',extras){
 bottom();btn('‹  '+label,14,491,82,35,fn,true,16);
 if(extras)extras();else txt(message,344,510,17,'#fff',457,'',regular);
 util(W-52,492,false)
}
function drawClip(){
 if(!clip)return;
 const t=clock()-clip.start,f=F[clip.id];
 if(t>f.length/8+.25){hush();return}
 c.save();c.beginPath();c.rect(0,0,W,480);c.clip();let x=scene==='map'?555:W-98;
 tile(f[Math.min(Math.floor(t*8),f.length-1)],x,481,.89);c.restore()
}
function card(){setScene('card');sound('TIMECLOK')}
function drawCard(){
 bg(13);txt(save.name,250,77,22,'#132339',235,'',regular);
 hit('Builder name',112,42,272,58,rename);
 btn('EDIT NAME',405,52,128,36,rename,false,16);
 for(let j=0;j<8;j++){
  let i=j+1,done=i===8?total()===7:save.won[i],id='13.'+(6+j),[x,y,w,h]=O[id];
  obj(id,done?0:1);if(hit(labels[i],x-w/2,y-h/2,w,h,()=>done?certificate(i):i===8?pop('Earn all seven certificates first!'):choose(i)))rect(x-w/2,y-h/2,w,h,'#fff4',6,'#a66003',2)
 }
 txt(total()+' OF 7 CERTIFICATES',320,378,26,'#ffeb56',440,'#781615');
 txt(total()===7?'Click Master Builder for your award!':'Choose a job or view a certificate.',320,409,17,'white',475,'#840d0d',regular);
 if(total()===7)btn('MASTER BUILDER',229,430,182,34,()=>certificate(8),true,17);
 else txt(local?'Progress saves in this browser.':'Saving unavailable in this browser.',320,441,14,'#fff6d4',460,'',regular);
 footer('Time card',home,'MAP')
}
function rename(){
 $('#shade').hidden=false;let input=$('input');input.value=save.name;input.focus();input.select()
}
$('form').onsubmit=e=>{e.preventDefault();save.name=$('input').value.trim()||'Builder';store();$('#shade').hidden=true;sound('TIMECLOK');cv.focus()};
$('form button').onclick=()=>{$('#shade').hidden=true;cv.focus()};
const awardInfo=[[0],[319,264,345,'#672b0d'],[430,102,308,'white'],[310,224,396,'#fffbbc'],[313,210,428,'#271814'],[321,65,341,'#49220b'],[321,211,420,'#522709'],[321,185,260,'#213747'],[321,241,293,'#522304']];
function certificate(i,celebrate=false){
 prevScene=scene;setScene('award');award=i;sound('TIMECLOK');voice=sound((60+i)+'.3',.82);
 if(celebrate)for(let j=0;j<12;j++)sparks(Math.random()*640,Math.random()*140,['#ffcc1f','#e73112','#fffaac','#39aeff'][j%4],14)
}
function showAward(){
 bg(60+award);const [x,y,w,col]=awardInfo[award];txt(save.name,x,y,31,col,w,'',regular);
 footer('',back,prevScene==='card'?'CARD':'MAP',()=>{
 btn('EDIT NAME',108,491,99,35,rename);
 btn('PRINT',216,491,68,35,()=>{let copy=document.createElement('canvas');copy.width=1280;copy.height=960;copy.getContext('2d').drawImage(cv,0,0);$('#print').src=copy.toDataURL();$('#print').decode().then(()=>window.print())});
 if(prevScene==='card')btn('TRUCK BOOK',294,491,109,35,book);else btn('TIME CARD',294,491,109,35,card,true);
 if(award!==8)btn(award<4&&save.jobs[award]?.done?'DECORATE':award===7?'GARAGE':'VISIT SITE',413,491,160,35,()=>choose(award));
 else btn('TONKA LAND',413,491,160,35,home)
 })
}
function book(){setScene('book');sound('PAGEOPEN')}
function drawBook(){
 bg(14);rect(17,16,606,448,'#fff3c7',9,'#101722',3);
 txt('TONKA TRUCK BOOK',320,46,32,'#11263b');
 for(let i=0;i<14;i++){
 let x=80+i%5*120+(i>=10?60:0),y=134+Math.floor(i/5)*128;
 const a=hit(trucks[i],x-56,y-60,112,120,()=>{setScene('pages');bookPage=i*3;sound('PAGETURN');voice=sound('page'+bookPage,.85)});
 if(a)rect(x-56,y-59,112,120,'#ffd344',6,'#132a41',2);
 preview('14.'+i,0,x,y,106,a?119:108)
 }
 footer('Choose a truck to look inside',home,'MAP')
}
function pages(){
 obj('14.15',bookPage);
 function flip(d){bookPage=(bookPage+d+42)%42;sound('PAGETURN');voice=sound('page'+bookPage,.85)}
 hit('Previous page',0,0,320,480,()=>flip(-1));hit('Next page',320,0,320,480,()=>flip(1));
 footer('',book,'BOOK',()=>{btn('‹ PREV',120,491,90,35,()=>flip(-1));txt(trucks[Math.floor(bookPage/3)]+'   '+(bookPage%3+1)+'/3',336,509,17,'white',222,'',regular);btn('NEXT ›',456,491,105,35,()=>flip(1),true)})
}

// Input regions are regenerated from the same positions as the artwork.
function cursor(e){
 const b=cv.getBoundingClientRect();pointer={x:(e.clientX-b.left)*W/b.width,y:(e.clientY-b.top)*536/b.height};return pointer
}
function action(button){if(!button)return;hush();if(button.name!=='Mute'&&button.name!=='Drive')sound('BTNCLIK2',.34);button.fn()}
cv.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;e.preventDefault();cv.focus();cv.setPointerCapture(e.pointerId);
 const {x,y}=cursor(e);drag={x,y,btn:at(x,y),id:viewKey};
 if(!ambient&&scene==='map')ambience(10);
 if(clip&&scene!=='map'&&y<480&&x>W-190&&y>270){hush();drag=null;return}
 if(clip)hush()
});
cv.addEventListener('pointermove',e=>{
 const p=cursor(e);if(!drag||drag.id!==viewKey)return;
 if(!drag.moved&&dist(p.x-drag.x,p.y-drag.y)>6){drag.moved=true;if(drag.btn?.info?.pick)action(drag.btn)}
 if(drag.moved&&drag.btn?.name==='Drive'&&p.y<480){drive(p.x+cam,p.y);drag.driving=true}
});
cv.addEventListener('pointerleave',()=>{if(!drag)pointer={x:-1,y:-1}});
cv.addEventListener('pointercancel',()=>{drag=null});
cv.addEventListener('pointerup',e=>{
 const p=cursor(e),d=drag;drag=null;
 if(!d||d.id!==viewKey||d.driving)return;
 if(d.moved&&d.btn?.info?.pick){let target=at(p.x,p.y);if(!target?.info?.pick)action(target)}
 else if(!d.moved||d.btn===at(p.x,p.y))action(d.btn);
 if(e.pointerType==='touch')pointer={x:-1,y:-1}
});
window.addEventListener('keydown',e=>{
 if(!$('#shade').hidden){if(e.key==='Escape')$('form button').click();return}
 let k=e.key.toLowerCase();if(k==='escape'){if(clip)hush();else{hush();back()}return}
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
 keys[k]=true;if(e.repeat)return;
 if(k==='m')action(hot.find(b=>b.name==='Mute'||b.name==='Sound on'));
 if(k==='h')sound('HORN');
 if(k===' '&&car&&['road','quarry'].includes(scene)&&!modal){hush();nearest()}
 if(scene==='pages'&&k.startsWith('arrow'))action(hot.find(a=>a.name===(k==='arrowright'?'Next page':'Previous page')))
});
window.addEventListener('keyup',e=>delete keys[e.key.toLowerCase()]);
window.addEventListener('blur',()=>{keys={};drag=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden){hush();ambient?.pause();motor?.pause()}else if(!save.mute){ambient?.play().catch(()=>{});motor?.play().catch(()=>{})}});
const renders={map,city,card:drawCard,award:showAward,book:drawBook,pages,quarry:()=>drawQuarry(),road:()=>drawRoad(),build:()=>drawBuild(),shop:()=>drawShop(),bay:()=>drawBay(),cab:()=>drawCab()};
function tick(now){
 T=now*.001;dt=clamp(T-last,0,.05);last=T;hot=[];c.save();c.setTransform(2,0,0,2,0,0);c.lineJoin='round';
 c.fillStyle='#122235';c.fillRect(0,0,W,536);
 if(anim&&!modal&&T>=anim.until){const f=anim.fn;anim=null;f()}
 renders[scene]();particles();drawClip();
 if(hintTime>T&&!modal){let top=scene==='bay'||scene==='build'?47:429;let width=Math.min(W-30,Math.max(130,hint.length*8.2+30));rect((W-width)/2,top,width,39,'#102136f5',7,'#ffcd1a',2);txt(hint,W/2,top+20,16,'#fff9dc',width-13,'',regular)}
 if(['bay','build','road','quarry'].includes(scene)){
  btn('?',W-144,9,31,29,()=>{modal='help';sound('PAGEOPEN')},true,18)
 }
 if(modal)dialog();
 c.restore();over=at(pointer.x,pointer.y);
 cv.style.cursor=over?(over.name==='Drive'?'crosshair':over.info?.pick?'grab':'pointer'):'default';
 requestAnimationFrame(tick)
}
function blueprint(){
 let b=$('#blue'),q=b.getContext('2d');b.width=innerWidth;b.height=innerHeight;
 let room=(innerWidth-parseFloat($('main').style.width))/2;
 if(room<95)return;
 const w=clamp(room*.95,170,440),span=Math.max(w*.77,innerHeight/3);
 for(let side=0;side<2;side++)for(let k=0;k<3;k++){
  const id=[0,5,10,6,1,8][side*3+k],rec=O['14.'+id][4][0],[sheet,sx,sy,sw,sh]=rec;
  let buf=document.createElement('canvas');buf.width=sw;buf.height=sh;let a=buf.getContext('2d');
  a.drawImage(images[sheet],sx,sy,sw,sh,0,0,sw,sh);
  let data=a.getImageData(0,0,sw,sh),d=data.data;
  for(let p=0;p<d.length;p+=4){
   let e=0;for(let t of [4,sw*4])for(let s=0;s<4;s++)e+=Math.abs(d[p+s]-(d[p+t+s]||0));
   d[p]=114;d[p+1]=194;d[p+2]=245;d[p+3]=Math.min(e*.57,216)
  }
  a.putImageData(data,0,0);q.save();q.translate(side?innerWidth-room/2:room/2,(k+.5)*span);q.rotate((side?1:-1)*.17);
  q.globalAlpha=.23;q.drawImage(buf,0,0,sw,sh*.78,-w*.45,-w*.35,w*.9,w*.70);
  q.strokeStyle='#6ba4cf';q.lineWidth=1;q.globalAlpha=.22;
  const L=w*.41;for(let y of [-w*.36,w*.36]){q.beginPath();q.moveTo(-L-12,y);q.lineTo(L+12,y);q.stroke();for(let x of [-L,L]){q.beginPath();q.moveTo(x,y-10);q.lineTo(x,y+10);q.stroke()}}
  q.restore()
 }
}
function start(){
 size();blueprint();$('#loading').hidden=true;
 window.addEventListener('resize',()=>{size();blueprint()});requestAnimationFrame(tick)
}
Promise.all(Object.entries(media.art).map(async([id,url])=>{let im=new Image();images[id]=im;im.src=url;await im.decode()})).then(start).catch(e=>{$('#loading').textContent='Could not read the game artwork.';console.error(e)});


let targets=[],world=1280,crusher=-50;
const wheels={0:['1.0',4,.82],2:['3.10',1,1],3:['2.6',3,.94],4:['3.2',1,1],5:['4.1',4,.72],6:['4.0',5,.73],7:['3.4',1,1],8:['3.8',1,1],9:['6.3',2,.76],12:['3.6',1,.97],13:['6.2',1,.75]};
function truck(id,x,y,dir=3,state=0,scale=1){
 const [key,n,s]=wheels[id];
 let r=O[key][4][dir*n+Math.min(n-1,state)];oval(x,y+(r[4]*s*.44-10)*scale,44*scale,8*scale,'#24170855');
 tile(r,x,y-10*scale,s*scale,true)
}
function spawn(x,y){
 car={x,y,dir:3,move:null,speed:0};cam=clamp(x-W*.46,0,world-W);crusher=-50
}
function drive(x,y,then=null,dir){
 if(anim||modal)return;
 x=clamp(x,site===1?105:42,world-45);y=site===1?clamp(y,107,438):route(x);
 car.move={x,y,then,dir}
}
function waitFor(seconds,fn,kind=''){
 anim={start:T,until:T+seconds,fn,kind}
}
function move(){
 if(modal)return;
 let p=car,dx=(keys.arrowright||keys.d?1:0)-(keys.arrowleft||keys.a?1:0),dy=(keys.arrowdown||keys.s?1:0)-(keys.arrowup||keys.w?1:0);
 if(!anim&&(dx||dy)&&!p.move?.then){
  if(site!==1){dx=dx||-dy;dy=0}
  drive(p.x+dx*65,p.y+dy*65)
 }
 if(p.move&&!anim){
  const m=p.move,u=m.x-p.x,v=m.y-p.y,len=dist(u,v);
  p.speed=Math.min(360,p.speed+dt*780);
  if(len<=p.speed*dt+1.5){
   p.x=m.x;p.y=m.y;p.move=null;p.speed=0;if(m.dir!=null)p.dir=m.dir;
   m.then?.()
  }else{
   const step=p.speed*dt/len;p.x+=u*step;p.y+=v*step;
   if(site!==1)p.y=route(p.x);
   p.dir=(Math.round(Math.atan2(u,-v)*6/PI)+12)%12;
   if(site!==1)p.dir=u<0?9:3;
   if(Math.random()<.78)dust(p.x-cam-Math.sign(u)*39,p.y+13,site===2?'#fff':'#dfb072')
  }
 }else p.speed=0;
 let ideal=clamp(p.x-W*.45,0,world-W);
 cam+=(ideal-cam)*Math.min(1,dt*7.5);
 if(p.move&&!motor&&!save.mute)motor=sound('DRIVEON1',.18,true);
 if(!p.move&&motor){motor.pause();motor=null}
}
function workTarget(name,x,y,r,fn,opts={}){
 let {dx=-68,dy=0,dir=3,small=false}=opts;
 const take=()=>drive(x+dx,y+dy,()=>{if(!anim)fn()},dir);
 targets.push({name,x,y,take});
 if(x<cam+12||x>cam+W-12)return;
 if(hit(name,x-cam-r,y-r-12,2*r,2*r+12,take))oval(x,y+r*.51,r*.84,9,'#fff9b666');
 point(x,y-(small?14:r*.52),false,small)
}
function nearest(){
 const a=targets.slice().sort((a,b)=>dist(car.x-a.x,car.y-a.y)-dist(car.x-b.x,car.y-b.y))[0];if(a)a.take()
}
function scrolling(){
 const a=targets.filter(t=>t.x<cam+14).at(-1),b=targets.find(t=>t.x>cam+W-14);
 if(a)btn('‹ '+a.name.toUpperCase(),9,190,115,34,a.take,true,14);
 if(b)btn(b.name.toUpperCase()+' ›',W-124,190,115,34,b.take,true,14);
 let left=W/2-97;
 rect(left-5,11,204,15,'#10243bea',7);
 for(let q of targets)oval(left+q.x/world*194,18.5,2.4,2.4,'#ffe128');
 rect(left+cam/world*194,13,194*W/world,11,'#fff2',3,'#efefda',1.2);
 oval(left+car.x/world*194,18.5,3.4,3.4,'#ff5834')
}
function hud(title,desc,value,max,tool,extra){
 plate(10,9,Math.max(130,title.length*8+65),29,false);
 txt(title.toUpperCase()+'   '+value+'/'+max,20,24,15,'#fff',270,'',heavy,'left');
 btn('↻  RESTART',W-106,9,96,29,()=>{modal='restart';if(site<7)voice=sound((60+site)+'.2',.75)},false,14);
 bottom();btn('‹  MAP',14,491,76,35,home,true,16);
 if(tool!=null){
  plate(101,490,147,37,true,inside(101,490,147,37));
  preview('14.'+tool,0,123,508,44,34);
  txt(trucks[tool].toUpperCase(),193,509,15,'#152136',96);
  hit('Horn',101,490,147,37,()=>sound('HORN'));
 }
 txt(desc,tool!=null?259:106,510,16,'#fffde4',W-(tool!=null?330:174)-(extra?114:0),'',regular,'left');
 if(extra)extra();
 util(W-52,492,false)
}
function dialog(){
 hot=[];rect(0,0,W,536,'#192034b8');
 if(modal==='help'){
  const pos=W/2-218;
  rect(pos,20,436,486,'#ffcf1c',9,'#10192c',4);
  txt((site===7?B.name:labels[site]).toUpperCase()+'   •   JOB GUIDE',W/2,47,23,'#132138',403);
  c.save();c.translate(pos+10,68);c.scale(.65,.65);
  if(site===7){let k=50+bay;bg(k);group(k,[0,1,2,3,4,5,6,7])}
  else obj([null,'1.67','2.79','3.232','4.49','5.110','6.137'][site]);
  c.restore();
  let tips=site===7?['Choose a part, then click the circle to fit it.','Tighten every bolt. Paint your truck or try the cab.']:site>=4?['Select a truck and click the marked spots.','For crane lifts, pick a part, then click its circle.']:site===1?['Click the arrows to scoop, then unload at the hopper.','Clear both colored piles and dig for gold.']:['Click the arrow to work. Your truck changes with the job.','Drive with the arrow keys. Press Space to work.'];
  tips.forEach((t,i)=>txt(t,W/2,400+i*21,15,'#101e31',409,'',regular));btn('BACK TO WORK',W/2-90,452,180,39,()=>modal='');return
 }
 let x=W/2-191;
 rect(x,150,382,202,'#ffdc49',9,'#131e2d',4);stripes(x+3,156,376,12);
 txt('RESTART THIS JOB?',W/2,204,28,'#111c2e');
 txt('Your certificates will stay on your time card.',W/2,243,15,'#182336',348,'',regular);
 btn('KEEP PLAYING',x+30,280,145,43,()=>modal='');btn('RESTART',x+205,280,145,43,()=>{
 if(scene==='bay'){delete J.fixed[bay];delete J.paint[bay];store();openBay(bay)}
 else{delete save.jobs[site];store();choose(site)}
 },true)
}
function quarry(){
 setScene('quarry');world=1280;
 J=save.jobs[1]??={piles:[0,0,0],rock:0,cave:0,cargo:'',gold:false,decor:[]};
 spawn(J.x??564,J.y??355);ambience(1)
}
function strike(x,y,fn,sfx='THUDSTON'){
 sound(sfx);sparks(x-cam,y,site===2?'#e6fcff':'#f5bf74',19);
 waitFor(.42,()=>{fn();J.x=car.x;J.y=car.y;store()},'dig')
}
function drawQuarry(){
 targets=[];hit('Drive',0,0,W,480,()=>drive(pointer.x+cam,pointer.y));move();
 c.save();c.beginPath();c.rect(0,0,W,480);c.clip();c.translate(-cam,0);bg(1);
 group(1,[30,31,32]);
 tile(F['1.1'][Math.min(49,Math.floor((T-crusher)*8))],1,161);obj('1.11',Math.min(4,J.cave));
 if(J.cave>=5)movie('1.14',1117,211,.72,9);
 const spots=[[455,411],[613,255],[844,228]];
 spots.forEach(([x,y],i)=>{if(J.piles[i]<3)obj('1.'+(4+i),J.piles[i])});
 obj('1.9',Math.min(J.rock,3));if(J.rock===3&&!J.gold)obj('1.27');
 if(J.gold)obj('10.0',0,124,283,1.4);
 J.stones??=[[291,360],[446,205]];
 for(let a of J.stones){
  let dx=a[0]-car.x,dy=a[1]-car.y,d=dist(dx,dy);
  if(d<64&&d>0&&car.move){a[0]=clamp(car.x+dx/d*64,190,1200);a[1]=clamp(car.y+dy/d*64,137,448)}
  obj('1.40',0,a[0],a[1])
 }
 const count=+(J.piles[1]===3)+(J.piles[2]===3)+Number(J.gold);
 let desc='Scoop the red and black piles. Dig the back wall for gold.';
 if(J.cargo){
  workTarget('Hopper',153,286,75,()=>strike(149,269,()=>{J.cargo='';crusher=T;sound('1.1',.36)},'THUDMTL'),{dx:102,dir:9});
  desc='Drive to the hopper on the left to empty your bucket.'
 }else{
  for(let i of [1,2,0]){
   if(J.piles[i]>=3)continue;
   let [x,y]=spots[i];
   workTarget(['Dirt','Black rocks','Red rocks'][i],x,y,57,()=>strike(x,y,()=>{
    J.piles[i]=Math.min(3,J.piles[i]+(i===0?3:1));J.cargo=['dirt','coal','ore'][i];
    if(i!==0)checkQuarry()
   }),{dx:-75,dy:11})
  }
  if(!J.gold)workTarget(J.rock===3?'Gold':'Rock wall',538,88,45,()=>strike(538,97,()=>{
   if(J.rock===3){J.gold=true;J.cargo='gold';sound('TIMECLOK');checkQuarry()}
   else{J.rock++;if(J.rock===3){sound('LATCH');pop('You found gold! Scoop it up.')}else J.cargo='stone'}
  }),{dx:0,dy:79,dir:0});
  if(J.cave<5)workTarget('Cave',1132,304,56,()=>strike(1110,305,()=>{J.cave++;if(J.cave===5)pop('You found the bat cave!')}),{dx:-114});
  if(J.piles[1]===3&&J.piles[2]===3&&!J.gold)desc='Dig into the marked wall, then scoop up the gold!'
 }
 truck(0,car.x,car.y,car.dir,anim?2:J.cargo?1:0);
 for(const [x,y]of [[454,92],[861,53]])hit('Back sign',x-cam-28,y-27,56,56,home);
 if(J.done)decorations();
 c.restore();scrolling();
 if(J.done)decorBar();else hud('Quarry',desc,count,3,0)
}
function checkQuarry(){
 if(J.piles[1]===3&&J.piles[2]===3&&J.gold&&!J.done){J.done=true;J.cargo='';win(1)}
}
const snowPath=[[0,425],[115,371],[170,330],[205,248],[267,213],[344,203],[570,262],[650,260],[820,205],[940,183],[1010,190],[1180,266],[1375,257],[1570,285],[1670,287],[1920,272]];
const sandPath=[[0,359],[164,299],[327,282],[534,244],[674,248],[840,275],[1390,282],[1610,278],[1850,238],[1908,240]];
function route(x){
 const list=site===2?snowPath:sandPath;
 for(let k=1;k<list.length;k++){let [u,v]=list[k-1],[a,b]=list[k];if(x<=a)return v+(b-v)*(x-u)/(a-u)}
 return list.at(-1)[1]
}
const snowJobs=[
 [2,'Push the snow off the road.',[345,463,588,719,822]],
 [3,'Hook the red car and tow it to safety.',[798,915]],
 [0,'Dig through the deep snow.',[1052,1155,1252,1350,1450,1553]],
 [3,'Tow the blue car out of the snow.',[1443,1570]],
 [4,'Scrape the last ice off the pass.',[1645,1730,1810,1870]],
 [3,'Rescue the last car by the lodge.',[1740,1870]]
];
const desertJobs=[
 [2,'Clear the rocks and brush from the road.',[176,335,455,596,735]],
 [0,'Dig a tunnel through the canyon.',[975,1118,1240]],
 [4,'Grade the dirt road up to the canyon.',[236,464,690,922,1154,1370]],
 [12,'Lay a fresh strip of asphalt.',[226,450,685,921,1140,1370]],
 [8,'Roll the asphalt smooth.',[235,465,695,928,1150,1370]],
 [7,'Paint the center line.',[226,450,680,920,1140,1370]],
 [14,'Lower both bridge sections into the gap.',[1465,1555]]
];
function road(){
 setScene('road');world=site===2?1920:1908;
 J=save.jobs[site]??={stage:0,step:0,decor:[]};
 spawn(J.x??(site===2?213:75),0);car.y=route(car.x);ambience(site)
}
function snowArt(){
 const phase=J.stage,d=J.step;
 for(let [start,end,n,steps]of [[13,20,0,5],[26,37,2,6],[21,25,4,4]]){
  for(let j=start;j<=end;j++){
   let order=n===4?j-start:end-j;
   if(phase<n||(phase===n&&order>=Math.floor((end-start+1)*d/steps)))obj('2.'+j)
  }
 }
 for(let [n,x,id] of [[1,798,'2.9'],[3,1443,'2.11'],[5,1740,'2.10']]){
  if(phase<=n){
   const carrying=phase===n&&d===1;
   let xx=carrying?car.x-(car.dir===9?-93:93):x;
   tile(F[id][Math.floor(F[id].length*.5)],xx,carrying?car.y+1:route(xx)+18,.75,true);
   if(carrying)line(xx,car.y,car.x,car.y,'#161b2a',2.3)
  }
 }
 movie('2.38',984,103,.6);
 for(let i=0;i<125;i++)oval((i*223+T*23)%world,(i*77+T*(30+i%32))%480,1.55,1.55,'#fff9')
}
function sandArt(){
 const phase=J.stage,d=J.step;
 group(3,[1,3,5,7,9,11]);if(phase!==6)obj('3.13');
 if(phase<7){let tool=desertJobs[phase][0],trainX=[181,279,375,465,561,656,1334][phase];
 point(trainX,55,true,true);hit('Train horn',trainX-cam-40,48,80,72,()=>sound('HORN'))}
 if(phase<=5){
  for(let z=0;z<44;z++){
   let j=z+114,x=O['3.'+j][0];
   let stage=phase;
   if(phase>=2&&d>0&&x<desertJobs[phase][2][d-1]+45)stage++;
   if(stage<=2)obj('3.'+j);
   else if(stage===3)obj('3.'+(j-44));
   else if(stage===4){obj('3.'+(j-88))}
  }
  for(let j=18;j<26;j++){
   let x=O['3.'+j][0];
   if(phase===5&&(!d||x>desertJobs[5][2][d-1]+45))obj('3.'+j)
  }
 }
 if(phase===0)desertJobs[0][2].forEach((x,i)=>{if(i>=d)obj('3.'+[203,204,206,202,203][i],0,x,route(x),1.17,true)});
 if(phase<=1){for(let [i,list]of [[0,[168,169,170,173,174]],[1,[163,164,165]],[2,[158,159,160]]])if(phase===0||i>=d)group(3,list)}
 if(phase>6||phase===6&&d>0)obj('3.178');
 if(phase>6){
  poly([[1396,248],[1554,244],[1663,300],[1447,322]],'#463d36','#776859',3);
  for(let i=0;i<3;i++)line(1440+i*66,280-i*3,1470+i*66,279-i*3,'#ebdac7',5);
  obj('3.180')
 }
 movie('3.198',1747,119,.68)
}
function roadNext(){
 const jobs=site===2?snowJobs:desertJobs,[tool,msg,path]=jobs[J.stage];
 let x=path[J.step];
 strike(x,route(x),()=>{
  J.step++;
  if(J.step>=path.length){
   J.stage++;J.step=0;
   if(J.stage===jobs.length){J.done=true;win(site);return}
   sound('HORN',.42);
   let first=jobs[J.stage][2][0];if(first<car.x-280){car.x=70;car.y=route(70);cam=0;car.dir=3}
   pop(jobs[J.stage][0]===14?'Helicopter ready!':trucks[jobs[J.stage][0]]+' ready!',1.55)
  }
 },tool===3?'LATCH':tool===14?'THUDMTL':site===2?'BLADE':tool===7?'SPRAY':'THUDSTON')
}
function drawRoad(){
 const jobs=site===2?snowJobs:desertJobs;
 let [tool,msg,path]=jobs[J.stage]||[2,'',[]];
 targets=[];hit('Drive',0,0,W,480,()=>drive(pointer.x+cam,pointer.y));move();
 c.save();c.beginPath();c.rect(0,0,W,480);c.clip();c.translate(-cam,0);bg(site);
 if(site===2)snowArt();else sandArt();
 if(!J.done){
  let x=path[J.step],y=route(x);
  if(!anim&&car.move&&!car.move.then&&Math.abs(car.x-x)<40){car.move=null;car.dir=3;roadNext()}
  if(tool===3&&J.step===1)msg='Tow the car to the next arrow.';
  
  
  workTarget(tool===3?J.step?'Rescue':'Tow car':tool===14?'Bridge':'Work here',x,y,56,roadNext,{dx:tool===3?72:tool===14?0:-30});
 }
 if(tool===14){
  let y=car.y-128,lower=anim?clamp((T-anim.start)/.42,0,1):0;
  obj('3.12',6+Math.floor(T*14)%2,car.x,y,.78,true);
  let ly=y+76+lower*61;
  line(car.x-20,y+23,car.x-39,ly,'#202731',1.5);line(car.x+18,y+23,car.x+37,ly,'#202731',1.5);
  obj(J.step?'3.181':'3.179',0,car.x,ly,.8,true)
 }
 else truck(tool,car.x,car.y,car.dir,tool===3&&J.step?2:anim?1:0,.91);
 for(let [x,y] of site===2?[[601,152],[1274,86],[1872,175]]:[[602,148],[1179,154],[1696,171]])hit('Back sign',x-cam-24,y-26,48,52,home);
 if(J.done)decorations();c.restore();scrolling();
 if(J.done)decorBar();
 else{
  hud(labels[site],msg,J.stage,jobs.length,tool===14?null:tool);
  plate(W/2-55,35,110,24);txt('STEP '+(J.step+1)+' OF '+path.length,W/2,48,13,'#ffeb77',102)
 }
}
const props={1:['1.68','1.73','1.74','1.75','1.71'],2:['2.82','2.84','2.85','2.87','2.88'],3:['3.200','3.188','3.190','3.185','3.257','3.260'],4:['4.24','4.50','4.53','4.55','4.54'],5:['5.128','5.129','5.131','5.133','5.79'],6:['6.173','6.174','6.177','6.105','6.101']};
function decorations(){
 let off=site<4?cam:0;
 for(let [id,x,y]of J.decor)obj(id,0,x,y,1,true);
 if(selected!=null){
  hit('Place decoration',0,0,W,480,()=>{if(J.decor.length>=40)J.decor.shift();J.decor.push([selected,pointer.x+off,pointer.y]);store();sound('LATCH');selected=null});
  if(pointer.y<480){c.globalAlpha=.7;obj(selected,0,pointer.x+off,pointer.y,1,true);c.globalAlpha=1}
 }
}
function decorBar(){
 bottom();btn('‹ MAP',14,491,68,35,home,true);
 props[site].forEach((id,i)=>{let x=91+i*48;const a=hit(id,x,488,43,40,()=>selected=selected===id?null:id,{pick:true});plate(x,488,43,39,selected===id,a);preview(id,0,x+21,507,38,35)});
 btn('UNDO',W-234,491,62,35,()=>{J.decor.pop();selected=null;store()});
 btn('TIME CARD',W-164,491,104,35,card,true);
 btn('↻ RESTART',W-108,9,98,29,()=>{modal='restart';if(site<7)voice=sound((60+site)+'.2',.75)});util(W-52,492,false);
 txt(selected?'Click to place it!':'Decorate your site!',W/2,52,18,'white',245,'#162638',regular)
}


// Each city stage carries its own tool, goal coordinates and payloads.
const cityWork={
 4:[
  [6,'Dig the pond.',[[529,116],[466,207]]],
  [9,'Fill the pond with water.',[[466,200]]],
  [5,'Set the footbridge across the pond.',[[506,150,31]]],
  [5,'Install the play equipment.',[[142,173,16],[352,272,18],[501,333,20]]],
  [5,'Finish the park.',[[158,311,24],[332,115,28],[396,360,55]]]
 ],
 5:[
  [6,'Dig out the foundation.',[[298,196],[446,243],[308,300],[428,352]]],
  [9,'Pour the castle footings.',[[303,197],[506,252],[222,279],[432,364]]],
  [5,'Lift the towers into place.',[[293,141,33],[539,177,36],[203,214,39],[452,302,42]]],
  [5,'Join the castle walls.',[[370,166,48],[448,199,50],[252,192,53],[493,249,56],[289,259,64],[364,310,66]]],
  [5,'Lift the keep and roof into place.',[[365,144,69]]],
  [5,'Lower the drawbridge.',[[301,354,73]]],
  [5,'Fly the flags!',[[190,124,121],[536,91,123]]]
 ],
 6:[
  [6,'Excavate the foundation.',[[313,179],[243,227],[392,207],[329,267],[482,221],[421,291]]],
  [5,'Set the pilings in the four holes.',[[306,187,20],[444,226,22],[252,232,24],[391,270,26]]],
  [13,'Drive the pilings down.',[[306,187],[444,226],[252,232],[391,270]]],
  [9,'Pour the concrete floor.',[[351,233]]],
  [9,'Pour the foundation walls.',[[241,183],[428,171],[486,270],[310,291]]],
  [5,'Erect the steel supports.',[[319,133,43],[497,181,46],[240,199,49],[430,259,52]]],
  [5,'Connect the steel beams.',[[399,168,55],[295,174,57],[444,223,59],[334,236,61]]],
  [5,'Stack three floors.',[[352,219,162],[352,141,162],[352,66,162]]],
  [5,'Choose a facade and fit the windows.',[[356,187,96]]]
 ]
};
let cityTool=-1,jobPlan=[],load=null;
const debris=[32,30,40,50];
function buildSite(){
 setScene('build');J=save.jobs[site]??={phase:0,placed:[],decor:[],skin:0};
 jobPlan=[[0,'Clear the old lot.',[[500,144],[505,339],[184,204],[326,269]]],
 [-1,'Survey the building site.',site===4?[[510,70],[596,92],[510,274],[363,231]]:site===5?[[280,107],[573,210],[422,389],[170,273]]:[[300,112],[527,190],[417,324],[181,243]]],...cityWork[site]];
 cityTool=-1;load=null;ambience(site)
}
function past(i,k){return J.phase>i||J.phase===i&&J.placed.includes(k)}
function layPond(){
 obj('4.4');
 if(J.phase===2){
  if(!past(2,0))obj('4.6');if(!past(2,1))obj('4.8');
  obj('4.33')
 }
 if(J.phase>=4){
  c.save();c.translate(478,171);c.scale(1.03,1.03);c.translate(-478,-171);
  c.beginPath();c.moveTo(490,89);c.bezierCurveTo(552,63,625,95,562,137);c.bezierCurveTo(486,179,577,212,513,246);c.bezierCurveTo(452,280,347,233,389,187);c.bezierCurveTo(418,153,509,179,490,89);
  c.fillStyle=grad(90,170,'#6fd3f9','#2180ae','#3cabc4');c.fill();c.strokeStyle='#804618';c.lineWidth=4;c.stroke();c.clip();
  for(let j=0;j<60;j++){let x=398+j*37%167+Math.sin(T+j*4)*5,y=89+j*49%176;line(x,y,x+11,y-1,'#c4f5ff99',1.6)}
  c.restore()
 }else if(J.phase===3)obj('4.5');
 if(past(4,0))obj('4.31',0,500,164,1.04,true);
 if(past(5,0))movie('4.15',142,173,.95);
 if(past(5,1))movie('4.17',352,272,.92);
 if(past(5,2))movie('4.19',501,333,.95);
 if(past(6,0))obj('4.24',0,158,311,1.23,true);
 if(past(6,1))movie('4.25',332,115,.91);
 if(past(6,2))obj('4.55',0,396,373,.85,true);
}
function layCastle(){
 if(J.phase===2){
  for(let j=0;j<4;j++)if(!past(2,j))obj('5.'+(j+7))
  return
 }
 obj('5.5');
 if(past(6,0)){obj('5.140');if(past(7,0))obj('5.73');
  if(past(8,0))movie('5.120',231,113,.96);if(past(8,1))movie('5.122',560,92,.96);return}
 for(let [p,i,j]of [[5,0,48],[5,1,50],[3,0,25],[4,0,33],[5,2,53],[3,1,27],[4,1,36],[5,3,56],[3,2,29],[5,4,64],[5,5,66],[4,2,39],[3,3,31],[4,3,42]])if(past(p,i))obj('5.'+j)
}
function layTower(){
 if(J.done){obj('6.6');obj('6.96',J.skin);return}
 if(J.phase===2){for(let k=0;k<6;k++)if(!past(2,k))obj('6.'+(13+k));return}
 const base=[[300,125],[548,196],[430,348],[172,271]];
 if(J.phase>=6)poly(base,grad(150,195,'#eee7cb','#aaa69d'),'#635b4e',3);
 if(J.phase<6)jobPlan[3][2].forEach(([x,y,j],k)=>{if(past(3,k)){
  let driven=past(4,k);obj('6.'+j,0,x,y-(driven?0:27),driven?.38:.85,true)
 }});
 for(let [phase,list] of [[6,[34,35,36,37]],[7,[43,46,49,52]],[8,[55,57,59,61]]])list.forEach((j,k)=>{if(past(phase,k))obj('6.'+j)});
 if(J.phase>=9){let levels=J.phase===9?J.placed.length:3;
 for(let j=0;j<levels;j++)obj('6.162',0,356,241-j*76,1,true)}
}
function takeLoad(i){
 if(anim)return;
 const [tool,msg,list]=jobPlan[J.phase];
 if(J.placed.includes(i))return;
 let [x,y,j]=list[i];
 if(tool!==-1&&cityTool!==tool){sound('WRNGPART');pop('Choose the '+trucks[tool]+' below.');return}
 if(tool===5&&load===null){pop('Pick up a part from the truck first.');return}
 if(tool===5&&list[load][2]!==j){pop('Look for the flashing circle for that piece.');sound('WRNGPART');return}
 if(J.phase===10&&site===6)J.skin=selected??0;
 const soundKey=tool===5?'CRANE1':tool===9?site===4?'SPLASH':'CEMENT':tool===-1?'LATCH':tool===13?'THUDMTL':'BLADE';
 sound(soundKey,.53);let old=J.phase;
 waitFor(tool===-1?.25:tool===5?.75:.85,()=>{
  J.placed.push(i);load=null;sparks(x,y,tool===9?'#b9eaff':'#ffdf53',11);sound(tool===5?'THUDMTL':'THUDSTON',.38);
  if(J.placed.length===list.length){
   J.phase++;J.placed=[];selected=null;
   if(J.phase===jobPlan.length){J.done=true;store();win(site);return}
   if(tool!==jobPlan[J.phase][0])cityTool=-1;
  }store()
 },'build');Object.assign(anim,{x,y,j,tool,i,old})
}
function workAnimation(){
 if(!anim||anim.kind!=='build')return;
 let {x,y,j,tool,start,until}=anim,r=clamp((T-start)/(until-start),0,1),ease=1-Math.pow(1-r,3);
 if(tool===-1)return;
 if(tool===5){
  let xx=95+(x-95)*ease,yy=344+(y-344)*r-Math.sin(PI*r)*110;
  let key=site+'.'+j;if(!O[key])key='6.'+j;
  line(xx,0,xx,yy,'#230f02',2);
  preview(key,site===6&&j===96?selected||0:0,xx,yy,115,110);
  oval(xx,yy-8,6,5,'#ffcb27')
 }else{
  let tx=109+(x-165)*ease,ty=368+(y-360)*ease;
  truck(tool,tx,ty,3,Math.floor(r*5),.85);
  if(tool===9)line(tx+44,ty,x,y,site===4?'#7fd4ff':'#c3bcb2',6);
  if(Math.random()>.4)dust(tx-33,ty+12)
 }
}
function drawBuild(){
 bg(J.phase===0?16:site);
 if(J.phase===0){
 jobPlan[0][2].forEach(([x,y],k)=>{if(!past(0,k))obj('16.'+debris[k],0,x,y,1,true)})
 }else if(J.phase===1){
 jobPlan[1][2].forEach(([x,y],k)=>{if(past(1,k))obj('4.34',0,x,y,1.6,true)})
 }else if(site===4)layPond();else if(site===5)layCastle();else layTower();
 if(J.phase>0)hit('Back sign',13,238,68,60,()=>choose(9));
 if(J.done){decorations();decorBar();return}
 let [tool,msg,list]=jobPlan[J.phase],ready=tool===-1||cityTool===tool;
 let left=list.map((_,i)=>i).filter(i=>!J.placed.includes(i));
 if(!anim){
  if(tool!==-1)truck(cityTool<0?tool:cityTool,96,352,3,0,.72);
  for(let i of left){
   const [x,y,j]=list[i],active=ready&&(tool!==5||load!==null&&j===list[load][2]);
   if(active)marker(x,y,16);else{oval(x,y,12,12,'#193042bb');txt('×',x,y,19,'#fff',20,'',regular)}
   hit('Spot '+i,x-27,y-37,54,66,()=>takeLoad(i))
  }
 }else workAnimation();
 if(!ready){
  const options=[0,6,9,13,5];
  rect(134,384,482,89,'#122034dd',8,'#88a0ae',1.5);
  options.forEach((id,i)=>{
   const x=141+i*94;
   let a=hit(trucks[id],x,390,89,77,()=>{if(anim)return;if(tool!==id){pop('Try the '+trucks[tool]+'.');sound('WRNGPART');return}cityTool=id;sound('DRIVEON1',.4)});
   plate(x,390,89,75,id===tool,a);preview('14.'+id,0,x+44,427,a?86:80,70)
  })
 }else if(tool===5&&!anim){
  const facade=site===6&&J.phase===10,options=facade?[0,1,2]:left;
  rect(114,393,517,79,'#13283eed',6,'#99b2be',1.5);
  options.forEach((i,k)=>{
   let x=123+k*83,key=site+'.'+list[facade?0:i][2],active=facade?selected===i:load===i;
   let a=hit('Payload '+i,x,399,77,65,()=>{load=facade?0:i;selected=facade?i:null;sound('LEVER')},{pick:true});
   plate(x,399,77,64,active,a);preview(key,facade?i:0,x+38,431,70,57)
  });
  if(options.length<=4){txt(load===null?'PICK A PART':'PLACE IT',547,423,18,'#ffdb36',118);txt(load===null?'Click or drag':'Click the circle',547,445,13,'#fff',119,'',regular)}
  if(load!==null&&pointer.y<390&&pointer.y>0){
   const key=site+'.'+list[load][2];c.globalAlpha=.65;
   line(pointer.x,0,pointer.x,pointer.y,'#081520',1.6);preview(key,facade?selected:0,pointer.x,pointer.y,78,70);c.globalAlpha=1
  }
 }
 const instruction=!ready?'Choose the '+trucks[tool]+' to start.':tool===5?load===null?'Pick up a part. '+msg:'Lower it onto the flashing circle.':msg;
 hud(labels[site],instruction,J.phase,jobPlan.length,null);
 btn('‹ CITY',14,491,76,35,()=>choose(9),true,16)
}

const bays={
 7:{name:'Monster Truck',truck:10,base:[12],bits:[[10,11],[18],[20],[14,16]],names:['Body','Roll bar','Grille','Tires'],bolts:[30,31,34,35],cab:71},
 8:{name:'Bulldozer',truck:2,base:[10],bits:[[11,13],[12],[17,19],[15]],names:['Engine','Roll cage','Tracks','Blade'],bolts:[33,34,35,37],cab:81},
 9:{name:'Grader',truck:4,base:[10,13],bits:[[11,12],[15,17,18],[21,23],[19]],names:['Rear wheels','Cab','Front wheels','Blade'],bolts:[24,25,26,27],cab:91}
};
let bay=7,B,V,pickedPaint=null,cabState;
function drawShop(){
 bg(12);group(12,[0,1,2]);
 for(let [i,x,y,sx,sy]of [[7,144,128,138,223],[8,298,235,293,350],[9,496,235,507,322]]){
  hit(bays[i].name,x-97,y-87,194,170,()=>openBay(i));
  sign(bays[i].name.toUpperCase(),sx,sy,i===7?139:107,()=>openBay(i),J.fixed[i])
 }
 hit('Back sign',420,86,70,65,home);
 const count=Object.values(J.fixed).filter(Boolean).length;
 footer('',home,'MAP',()=>{
  txt('Pick a truck to fix and paint.',245,509,16,'white',272,'',regular);
  btn(count===3?'CERTIFICATE':count+' / 3 FIXED',406,490,159,36,()=>count===3?certificate(7):pop('Fit the missing parts and tighten every bolt.'),true,16)
 })
}
function openBay(i){
 setScene('bay');bay=i;B=bays[i];J=save.jobs[7];V=J.paint[bay]??={fitted:[],tight:[],color:{}};pickedPaint=null;ambience(i)
}
function component(j){
 const id=bay+'.'+j;
 let frame=V.color[j]??1;
 if(O[id][4].length===1||j===18&&bay===7&&V.color[j]==null)frame=0;
 obj(id,frame)
}
function drawBay(){
 bg(bay);
 for(let j of B.base)component(j);
 for(let k=0;k<4;k++)if(V.fitted.includes(k))for(let j of B.bits[k])component(j);
 const fitted=V.fitted.length===4,done=V.tight.length===4;
 let desc=fitted?done?'Choose a paint color, then click a truck part.':'Click each bolt to tighten it.':'Fit the four parts to the truck.';
 if(!fitted){
  rect(7,383,626,93,'#0b192bcf',8,'#b5cad6',1.4);
  B.bits.forEach((group,i)=>{
   let x=18+i*154,j=group[0],id=bay+'.'+j;
   if(V.fitted.includes(i)){txt('✓',x+69,427,38,'#8ef685',58,'',regular);return}
   let a=hit(B.names[i],x,389,139,80,()=>{selected=i;sound('TRKPART')},{pick:true});
   plate(x,389,139,78,selected===i,a);preview(id,(bay===7&&j===18)?0:Math.min(1,O[id][4].length-1),x+69,417,119,47);
   txt(B.names[i].toUpperCase(),x+69,454,15,selected===i?'#18293a':'white',130)
  });
  if(selected!==null){
   let i=selected,j=B.bits[i][0],id=bay+'.'+j,[x,y,w,h]=O[id];
   desc='Fit the '+B.names[i].toLowerCase()+' at the flashing circle.';
   c.globalAlpha=.36;for(let j of B.bits[i])component(j);c.globalAlpha=1;
   marker(x,y);hit('Fit part',x-Math.max(39,w*.42),Math.max(0,y-Math.max(39,h*.39)),Math.max(78,w*.84),Math.max(78,h*.78),()=>{
    V.fitted.push(i);selected=null;store();sound('LATCH');sparks(x,y)
   });
   if(pointer.y<380&&drag){c.globalAlpha=.7;preview(id,0,pointer.x,pointer.y,118,84);c.globalAlpha=1}
  }
 }else if(!done){
  for(let j of B.bolts){
   let id=bay+'.'+j,[x,y]=O[id],locked=V.tight.includes(j);
   if(!locked)marker(x,y,12);obj(id,locked?1:0,x,y,1.3,true);
   if(!locked)hit('Bolt '+j,x-20,y-25,40,48,()=>{
    sound('WRENCH');V.tight.push(j);sparks(x,y);
    if(V.tight.length===4){
     J.fixed[bay]=true;pop('Ready to paint!');sound('HORN');
     if(Object.values(J.fixed).filter(Boolean).length===3&&!save.won[7]){store();win(7);return}
    }store()
   })
  }
 }else{
  hit('Paint truck',0,0,640,383,()=>{
   if(pickedPaint===null){pop('Pick a color at the bottom.');return}
   let nearest=null,score=Infinity;
   for(let j of [...B.base,...B.bits.flat()]){
    let id=bay+'.'+j,[x,y,w,h,frames]=O[id];if(frames.length<8)continue;
    let d=dist((x-pointer.x)/w,(y-pointer.y)/h);if(d<score){score=d;nearest=j}
   }
   if(nearest!==null){V.color[nearest]=pickedPaint;sound('SPRAY');store();sparks(pointer.x,pointer.y,paints[pickedPaint-2])}
  });
  const paints=['#ec2923','#ff8e16','#ffd900','#33d032','#0254e8','#ad2bc5'];
  rect(10,388,620,82,'#0f2035e8',8,'#8e9fac',1.4);
  for(let i=0;i<6;i++){
   let x=44+51*i;
   if(hit('Paint '+i,x-23,391,46,76,()=>{pickedPaint=i+2;sound('LEVER')})||pickedPaint===i+2)rect(x-22,393,44,72,'#ffdb40',5,'#fff3a1',1.5);
   preview('7.'+(i+2),0,x,429,36,65)
  }
  btn('PAINT ALL',339,408,93,40,()=>{
   if(!pickedPaint){pop('Choose a paint color first.');return}
   for(let j of [...B.base,...B.bits.flat()])if(O[bay+'.'+j][4].length>1&&!(bay===7&&j===14||bay===9&&[11,21].includes(j)||bay===8&&j===19))V.color[j]=pickedPaint;
   sound('SPRAY');store()
  });
  btn('WASH',442,408,66,40,()=>{V.color={};pickedPaint=null;store();sound('SPLASH')});
  btn('CAB ›',518,408,103,40,openCab,true,19)
 }
 let [bx,by]=bay===7?[599,106]:bay===8?[589,111]:[571,151];
 hit('Back sign',bx-25,by-27,50,54,back);
 btn('↻ RESTART',532,9,98,29,()=>{modal='restart';if(site<7)voice=sound((60+site)+'.2',.75)});
 footer('',back,'GARAGE',()=>txt(desc,333,509,16,'#fff',456,'',regular))
}
function openCab(){
 setScene('cab');cabState={running:false,tilt:0,road:0,speed:0};sound('LATCH')
}
function drawCab(){
 const s=cabState,id=B.cab;
 bg(id);
 if(s.running){
  s.speed=Math.min(1,s.speed+dt*.7);s.road+=s.speed*dt;
  let turn=((keys.arrowleft||keys.a)?-1:0)+((keys.arrowright||keys.d)?1:0);
  if(turn)s.tilt=clamp(s.tilt+turn*dt*2,-1,1);
  for(let j=0;j<12;j++){
   let t=(j/12+s.road*.77)%1,v=t*t,y=47+v*256,x=320-s.tilt*95*v;
   for(let i of [-1,1]){
    let dx=i*(13+v*329);obj('1.68',0,x+dx,y,Math.max(.07,v*2.25),true)
   }
   line(x,y,x,y+v*22,'#fff2ae',.6+v*7)
  }
 }
 obj(id+'.0',0);
 if(id===71||id===91){
  let x=id===71?242:320,y=id===71?228:260;
  c.save();c.translate(x,y);c.rotate(s.tilt*.97);
  if(id===91)obj('91.41',0,0,0);
  else{
   for(let j of [13,14,16]){let [xx,yy]=O['71.'+j];obj('71.'+j,0,xx-x,yy-y)}
   for(let j of [-1,1])line(0,0,63*j,-13,'#24252b',12);
   rect(-31,-16,62,32,'#292b30',7,'#111',2);txt('Tonka',0,0,15,'#ffca28',53)
  }c.restore()
 }else{
  for(let i of [-1,1]){let x=321+200*i;line(x,402,x+20*s.tilt,283,'#30363c',13);oval(x+20*s.tilt,283,17,25,'#141c26')}
 }
 function motorSwitch(){s.running=!s.running;if(s.running){motor=sound('DRIVEON1',.32,true)}else{motor?.pause();s.speed=0;sound('DRVOFF1')}}
 hit('Wheel',161,140,312,202,()=>sound('HORN'));
 hit('Back sign',1,id===91?281:43,64,90,()=>openBay(bay));
 footer('',()=>openBay(bay),'BAY',()=>{
  btn(s.running?'STOP':'START',108,490,95,36,motorSwitch,true);
  btn('‹ LEFT',213,490,90,36,()=>s.tilt=clamp(s.tilt-.55,-1,1));btn('RIGHT ›',314,490,90,36,()=>s.tilt=clamp(s.tilt+.55,-1,1));
  btn('HORN',415,490,83,36,()=>sound('HORN'));btn('EXIT',509,490,64,36,back)
 })
}
