const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const dir=fs.mkdtempSync(path.resolve(__dirname,'qa-'));
const ch=spawn(chrome,['--headless=new','--disable-gpu','--disable-background-networking','--disable-sync','--no-first-run','--no-default-browser-check','--disable-extensions','--mute-audio','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
let err='',ws,seq=0,rcb=new Map(),problems=[];ch.stderr.on('data',d=>err+=d);
const send=async(method,params={})=>{let id=++seq;return new Promise((resolve,reject)=>{rcb.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})};
async function run(expr){let res=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||res.exceptionDetails.text);return res.result.value}
async function snap(name){await sleep(165);let {data}=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(__dirname,name+'.png'),Buffer.from(data,'base64'))}
async function click(x,y){let p=await run('(()=>{let r=cv.getBoundingClientRect();return [r.x+r.width*'+x+'/W,r.y+r.height*'+y+'/536]})()');for(let type of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:p[0],y:p[1],button:'left',clickCount:1});await sleep(80)}
async function press(s){let r=await run('(()=>{let b=hot.find(a=>a.name==='+JSON.stringify(s)+');return b?[b.x+b.w/2,b.y+b.h/2]:null})()');if(!r)throw Error('Missing '+s+' in '+await run('scene+" "+hot.map(a=>a.name)'));await click(...r)}
async function dimensions(width,height){await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await sleep(70)}
const allowedScripts=new Map([[path.resolve(__dirname,'play.cjs'),()=>require('./play.cjs')]]);
async function ready(){for(let i=0;i<100;i++){if(await run('!!document.querySelector("#loading")?.hidden&&hot.length>0'))return;await sleep(100)}throw Error('Timeout '+problems)}
(async()=>{
 let file=path.join(dir,'DevToolsActivePort');
 for(let i=0;i<100&&!fs.existsSync(file);i++)await sleep(75);
 if(!fs.existsSync(file))throw Error(err.slice(-800));
 const port=Number(fs.readFileSync(file,'utf8').split('\n')[0]);
 let targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>ws.onopen=r);
 ws.onmessage=e=>{let msg=JSON.parse(e.data);if(msg.id){let p=rcb.get(msg.id);if(p){msg.error?p.reject(msg.error):p.resolve(msg.result);rcb.delete(msg.id)}}else if(msg.method==='Runtime.exceptionThrown'){let info=msg.params.exceptionDetails.exception?.description;problems.push(info);console.error(info)}};
 await send('Runtime.enable');await send('Page.enable');await dimensions(1366,860);
 await send('Page.navigate',{url:pathToFileURL(path.resolve(__dirname,'../outputs/Tonka Construction.html')).href});await sleep(300);await ready();
 console.log('Game ready');await snap('main');
 if(process.argv[2]){
  const loadScript=allowedScripts.get(path.resolve(process.argv[2]));
  if(!loadScript)throw Error('Unsupported smoke script: '+process.argv[2]);
  await loadScript()({click,dimensions,press,ready,run,send,sleep,snap});
 }
 if(problems.length)throw Error(problems.join(' '));console.log('Smoke passed')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(ws){await Promise.race([send('Browser.close'),sleep(1500)]).catch(()=>{});ws.close()}if(ch.exitCode===null)await sleep(800);if(ch.exitCode===null)ch.kill();await sleep(300);if(dir.startsWith(__dirname+path.sep+'qa-'))fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})});
