const assert=require('assert');
module.exports=async ({dimensions,press,ready,run,send,sleep,snap})=>{
await dimensions(1120,700);
await press('TIME CARD');await press('EDIT NAME');
await run("document.querySelector('input').value='Joe';document.querySelector('form').requestSubmit()");
await press('‹  MAP');await press('QUARRY');await sleep(350);
assert(await run('voice && !voice.paused && voice.currentTime>0'),"Joe audio didn't start");
await press('Mute');await press('?');await snap('instructions');await press('BACK TO WORK');
await press('Black rocks');await sleep(1800);
assert(await run('J.cargo==="coal"'),"first load");
await send('Page.reload');await sleep(450);await ready();await press('QUARRY');
assert(await run('J.cargo==="coal"&&save.name==="Joe"'),"reload");
await press('↻  RESTART');await press('KEEP PLAYING');
assert(await run('J.cargo==="coal"'),"cancel restart");
console.log('Name, help, Joe voice, scoop, reload and restart cancel passed');
await run(`window.realRAF=window.requestAnimationFrame;window.requestAnimationFrame=()=>{};`);
await sleep(140);
await run(`window.stepTest=()=>{
 let t=T+.05;tick(t*1000)
};
window.testClick=(name)=>{
 stepTest();
 let desired=hot.find(a=>a.name===name);
 if(!desired)throw Error(scene+' missing '+name+' '+hot.map(b=>b.name));
 let x=desired.x+desired.w/2,y=desired.y+desired.h/2;
 let r=cv.getBoundingClientRect();
 if(x<0||x>W||y<0||y>536||at(x,y)!==desired){
 let point=null;
 for(let px=Math.max(0,desired.x+2);px<Math.min(W,desired.x+desired.w);px+=3){
 for(let py=Math.max(0,desired.y+2);py<Math.min(535,desired.y+desired.h);py+=3)if(at(px,py)===desired){point={x:px,y:py};break}
 if(point)break
 }
 if(!point)throw Error('Unreachable '+name+' '+scene+' '+hot.map(b=>b.name));
 x=point.x;y=point.y
 }
 let params={clientX:r.x+x/W*r.width,clientY:r.y+y/536*r.height,pointerId:1,pointerType:'mouse',button:0};
 pointer={x,y};let b=at(x,y);action(b);stepTest();
 let i=0;
 while((anim||(['quarry','road'].includes(scene)&&car.move))&&i++<220){stepTest()}
 for(let i=0;i<3;i++)stepTest()
 if(i>=220)throw Error('Stuck after '+name+' in '+scene);
 return scene
};
window.testWork=(text)=>{
 stepTest();let chosen=hot.find(a=>a.name===text||a.name.includes(text.toUpperCase()+' ›')||a.name==='‹ '+text.toUpperCase());
 if(!chosen)throw Error('Cannot find '+text+' among '+hot.map(a=>a.name));
 return testClick(chosen.name)
};
stepTest()`);
const play=async str=>run(str);
const test=async id=>{let result=await run('testClick('+JSON.stringify(id)+')');return result};
const result=async i=>{assert(await run('scene==="award"&&award==='+i+'&&save.won['+i+']'),"certificate "+i+" missing");console.log('Certificate '+i+' passed');await test('‹  MAP')};
await play(`testWork('Hopper');for(let name of ['Black rocks','Black rocks','Red rocks','Red rocks','Red rocks','Rock wall','Rock wall']){testWork(name);testWork('Hopper')};testWork('Rock wall');testWork('Gold');`);
await result(1);
for(let i=2;i<=3;i++){
 await test(i===2?'SNOWY MOUNTAIN':'DESERT');
 await play(`for(let n=0;scene==='road'&&n<50;n++){stepTest();testWork(targets[0].name)}`);
 await result(i)
}
for(let i=4;i<=6;i++){
 await test('TONKA CITY');await test(['PARK','CASTLE','SKYSCRAPER'][i-4]);
 await play(`for(let n=0;scene==='build'&&n<80;n++){
  const [tool,msg,list]=jobPlan[J.phase];
  if(cityTool!==tool&&tool!==-1)testClick(trucks[tool]);
  let k=list.findIndex((_,i)=>!J.placed.includes(i));
  if(tool===5)testClick("Payload "+(J.phase===10?1:k));
  testClick('Spot '+k)
 }`);
 await result(i);
}
await test('GARAGE');
for(let i=7;i<=9;i++){
 await test(['MONSTER TRUCK','BULLDOZER','GRADER'][i-7]);
 await play(`for(let name of B.names){testClick(name);testClick('Fit part')};for(let j of B.bolts)testClick('Bolt '+j)`);
 if(i<9){
 await test('Paint 4');await test('PAINT ALL');await snap('colored'+i);
 await test('CAB ›');await test('START');await test('RIGHT ›');await snap('inside'+i);await test('EXIT')
 }
}
await result(7);
await test('TIME CARD');await snap('completecard');await test('MASTER BUILDER');await snap('complete');
assert(await run('award===8&&total()===7&&save.name==="Joe"'),'Master Builder');
console.log('Master Builder passed');
await test('TONKA LAND');await test('Truck book');await test('Front Loader');await play("for(let i=0;i<42;i++)testClick('NEXT ›')");
await test('‹  BOOK');await test('‹  MAP');await test('DESERT');await test('3.200');await test('Place decoration');
assert(await run('J.decor.length===1'));await test('UNDO');await test('↻ RESTART');await test('RESTART');assert(await run('!J.stage&&total()===7'));console.log('42 book pages, decorations, undo, restart and retained certificates passed');
await run('window.requestAnimationFrame=realRAF;requestAnimationFrame(tick)');
};

