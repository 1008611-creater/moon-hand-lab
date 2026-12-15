(()=>{
'use strict';
const $=id=>document.getElementById(id),cv=document.querySelector('canvas'),c=cv.getContext('2d'),video=document.querySelector('video'),dialog=document.querySelector('dialog');
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),mix=(a,b,k)=>a+(b-a)*clamp(k),smooth=k=>clamp(k)**2*(3-2*clamp(k));
let fistHeld=false,anchor,pendingCam,s,run,origin,hasRecord,drag,hold,pausedHold,palm,point,seen=[],ambig=false,cameraStop,epoch=0,loading=false,show=0,prev=0,lastPaint=0,ctx,notice='',noteEnd=0;
function sound(freq,duration=.09){if(!ctx||ctx.state!=='running')return;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*.42,ctx.currentTime+duration);g.gain.setValueAtTime(.12,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+duration)}
function unlock(){try{ctx??=new AudioContext();ctx.resume().catch(()=>{})}catch{}}
document.addEventListener('pointerdown',unlock);
function reset(){s={x:500,y:230,t:0,power:.55,cut:null};origin=230;hasRecord=run=pausedHold=ambig=false;hold=drag=palm=point=null;show=noteEnd=0;prev=performance.now()}
function msg(text){notice=text;noteEnd=performance.now()+1700}
function grab(x,y){s.x=clamp(x,300,700);s.y=clamp(y,115,328);s.t=0;s.cut=null;hasRecord=false;run=false;origin=s.y;s.power=(328-origin)/213}
function drop(){if(s.t>0)return;origin=s.y;s.power=clamp((328-origin)/213);hasRecord=run=true;hold=drag=null;pausedHold=false;prev=performance.now()}
function sample(t){s.t=clamp(t);const k=clamp((s.t-.4)/.18);s.y=s.t<.4?mix(origin,361,(s.t/.4)**2):361+(24+29*s.power)*(1-(1-k)**2)-6*smooth((s.t-.58)/.32);if(s.t===0){s.cut=null;palm=point=null}}
function scrub(t){run=false;sample(t)}
function cutAt(y){if(!hasRecord||s.t===0)return;s.cut=clamp((y-390)/68,-1,1)}
function near(h){return Math.hypot(h.x-s.x,h.y-s.y)<102}
const closes=h=>h.pose==='fist'||h.pose==='pinch';
function take(h){
 fistHeld=h.pose==='fist';anchor={x:h.base.x*1000,y:h.base.y*600,bx:s.x,by:s.y};
 hold=h.id;pausedHold=false;sound(760);grab(s.x,s.y);
}
function frame(hands,conflict){if(show||dialog.open)return;seen=hands.map(h=>({...h,x:h.x*1000,y:h.y*600}));ambig=conflict;
 if(conflict||!seen.length){if(hold!=null)pausedHold=true;palm=point=null;return}
 if(drag||run)return;
 if(s.t===0){let h=seen.find(v=>v.id===hold);
  if(hold!=null&&!h)pausedHold=true;
  if(hold==null||pausedHold){
   h=seen.find(v=>closes(v)&&(hold==null||v.id===hold||seen.length===1));
   if(!h)return;
   take(h);
  }
  if(closes(h)){
   if(h.pose==='fist')fistHeld=true;
   const px=h.base.x*1000,py=h.base.y*600;
   const x=anchor.bx+(px-anchor.x)*1.22,y=anchor.by+(py-anchor.y)*1.85;
   grab(Math.abs(x-s.x)>3?x:s.x,Math.abs(y-s.y)>3?y:s.y);
   if(x<300||x>700){anchor.x=px;anchor.bx=s.x}
   if(y<115||y>328){anchor.y=py;anchor.by=s.y}
  }else if(!h.edge&&(h.pose==='palm'||(!fistHeld&&['point','open'].includes(h.pose))||(fistHeld&&h.pose==='open'&&h.folded===0&&h.gap>.82)))drop();return}
 if(!palm&&!point&&seen.length===1&&closes(seen[0])&&(s.t===1||(seen[0].pose==='pinch'&&seen[0].folded<3))){
  const h=seen[0];sample(0);take(h);return
 }
 const a=seen.find(v=>v.pose==='palm'&&v.id!==point?.id),b=seen.find(v=>v.pose==='point'&&v.id!==palm?.id);
 if(!a)palm=null;if(!b)point=null;
 if(a){if(!palm||palm.id!==a.id)palm={id:a.id,x:a.x};let dx=a.x-palm.x;if(Math.abs(dx)>5){palm.x=a.x;if(Math.abs(dx)<205)scrub(s.t+dx/270)}if(s.t===0)return}
 if(b&&b.x>15&&b.x<985&&b.y>15&&b.y<585){if(!point||point.id!==b.id){point={id:b.id,y:b.y,cut:s.cut??0};s.cut=point.cut}const d=b.y-point.y;if(Math.abs(d)>3)s.cut=clamp(point.cut+d/115,-1,1)}
}
function stopCam(){epoch++;pendingCam?.abort();pendingCam=null;cameraStop?.();cameraStop=null;for(const t of video.srcObject?.getTracks()||[])t.stop();video.srcObject=null;video.hidden=true;seen=[];loading=ambig=pausedHold=false;hold=palm=point=null;$('camera').textContent='开启前摄'}
function error(e){stopCam();$('notice').textContent=e.name==='NotAllowedError'?'没有获得相机权限，仍可用鼠标或触屏。':('前摄暂不可用。'+String(e.message||'请切换浏览器').slice(0,115));if(!dialog.open)dialog.showModal()}
$('camera').onclick=async()=>{if(cameraStop||loading){stopCam();return}show=0;pendingCam=new AbortController();const n=++epoch;loading=true;$('camera').textContent='取消开启';$('notice').textContent='';try{let off=await window.startHands(video,(h,b)=>{if(epoch===n)frame(h,b)},e=>{if(epoch===n)error(e)},pendingCam.signal);if(n!==epoch||document.hidden){off();return}cameraStop=off;video.hidden=false;loading=false;$('camera').textContent='关闭前摄'}catch(e){if(n===epoch)error(e)}};
window.addEventListener('pagehide',stopCam);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam()});
$('help').onclick=()=>{if(hold!=null)pausedHold=true;palm=point=null;dialog.showModal()};$('closeHelp').onclick=()=>dialog.close();$('reset').onclick=reset;
$('demo').onclick=()=>{if(show){reset();return}reset();show=performance.now()};
$('play').onclick=()=>{show=0;if(run){run=false;return}if(s.t>=1)sample(0);if(!s.t)drop();else{run=true;prev=performance.now()}};
$('section').onclick=()=>{show=0;if(!hasRecord||!s.t){msg('先松开球，让它落入沙盘');return}run=false;s.cut=s.cut==null?0:null;point=null};
$('replay').oninput=e=>{show=0;palm=null;scrub(+e.target.value/1000)};
function xy(e){const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*600/r.height]}
cv.onpointerdown=e=>{if(drag||run)return;show=0;const [x,y]=xy(e);if(!s.t&&!near({x,y})){msg('从亮球上按住，再往上提');return}cv.setPointerCapture(e.pointerId);hold=null;pausedHold=false;drag={id:e.pointerId,ball:s.t===0,x,y,ox:s.x,oy:s.y};if(drag.ball)sound(760);else cutAt(y)};
cv.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const [x,y]=xy(e);if(drag.ball)grab(drag.ox+x-drag.x,drag.oy+y-drag.y);else cutAt(y)};
cv.onpointerup=e=>{if(e.pointerId!==drag?.id)return;if(drag.ball)drop();drag=null};cv.onpointercancel=()=>{drag=null};
function demo(t){run=false;hasRecord=false;s.cut=null;s.x=500;if(t<3){grab(500+45*Math.sin(t*2),230-82*smooth(t/2)+34*smooth((t-2)/.8));return '捏住 · 故意停一下'}s.x=500+45*Math.sin(6);origin=182;s.power=.685;hasRecord=true;if(t<5){sample((t-3)/1.55);return '张开两指 · 让球落下'}if(t<7){sample(1-.41*smooth((t-5)/2));return '左掌往回拨'}if(t<10){sample(.59);s.cut=.8-.8*smooth((t-7)/3);return '左掌停住 · 右手移动切面'}if(t<12){sample(.59+.32*smooth((t-10)/2));s.cut=0;return '切面留下 · 时间向前'}if(t<14){sample(.91*(1-smooth((t-12)/2)));s.cut=0;return '倒回松手前'}if(t<15){grab(500+45*Math.sin(6),182+68*smooth(t-14));return '再接住 · 这一次放低一点'}show=0;msg('轮到你了 · 握拳或捏合抓球');return ''}
function ring(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=2.4;c.stroke()}
function drawHand(h){const color=h.pose==='point'?'#ffd98a':'#98ffe2';c.save();c.lineJoin=c.lineCap='round';c.globalAlpha=.52;for(const seq of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){c.beginPath();for(const i of seq)c.lineTo(h.points[i].x*1000,h.points[i].y*600);c.strokeStyle=color;c.lineWidth=5;c.stroke()}c.globalAlpha=1;ring(h.x,h.y,14,color);c.restore()}
function ghost(t){
 function cue(x,y,label,color){c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle='#071c2cda';c.lineWidth=1.6;c.beginPath();c.roundRect(-36,-16,72,32,16);c.fill();c.stroke();c.fillStyle=color;c.font='600 15px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,0);c.restore()}
 if(t<3||t>=14){for(let i of [-1,1])ring(s.x+i*31,s.y,9,'#9af9da');cue(s.x+95,s.y,'捏合','#9af9da')}
 else if(t>=5){let x=370-140*smooth((t-5)/2)+110*smooth((t-10)/2)-160*smooth((t-12)/2);cue(x,199,'掌心','#9af9da');if(t>=7&&t<12)cue(853,390+68*s.cut,'食指','#ffe09c')}
}
function paint(now){requestAnimationFrame(paint);if(now-lastPaint<(cameraStop?31:16))return;lastPaint=now;let help='';if(show)help=demo((now-show)/1000);else if(run){const old=s.t;sample(s.t+Math.min(80,now-prev)/1520);if(old<.4&&s.t>=.4)sound(130,.23);if(s.t===1)run=false}prev=now;
 c.setTransform(1.5,0,0,1.5,0,0);paintScene(c,s);if(!s.t)ring(s.x,s.y,38+2*Math.sin(now/320),hold!=null?'#8dffe1':'#ffecbbaf');if(s.cut!=null)for(const x of [140,860])ring(x,390+s.cut*68,9,'#a1ffef');if(!show)seen.forEach(drawHand);else ghost((now-show)/1000);
 const cam=!!cameraStop;const aim=seen.find(h=>h.id===hold)||seen[0];
 if(cam&&!show&&aim&&!s.t){
  const held=hold!=null&&!pausedHold;
  c.save();c.beginPath();c.moveTo(aim.x,aim.y);c.lineTo(s.x,s.y);c.strokeStyle=held?'#91ffcfcc':'#ffffff55';c.lineWidth=2;c.setLineDash([5,7]);c.stroke();c.setLineDash([]);
  if(held){ring(s.x,s.y,43,'#94ffd9');ring(aim.x,aim.y,22,'#94ffd9')}
  else{c.beginPath();c.arc(aim.x,aim.y,23,-Math.PI/2,-Math.PI/2+Math.PI*2*clamp((1.12-aim.gap)/.66));c.strokeStyle='#ffe18a';c.lineWidth=5;c.stroke()}
  c.restore();
 }
 const poseText={fist:'握拳',pinch:'已捏合',point:'食指',palm:'手掌',open:'已张开',unknown:'看到手了'};
 $('hint').textContent=help||(now<noteEnd?notice:loading?(video.hidden?'等待相机授权':'已打开前摄 · 正在加载识别模型'):ambig?'两只手请分开一点':run?'观察撞击':cam&&!seen.length?'还没看到手 · 张开五指，手腕也放进画面':cam&&aim?.edge?'手快出画了 · 往镜头中间移一点':cam&&aim?.span<.085?'手离得太远 · 靠近镜头一点':pausedHold?'球已停住 · 握拳或捏合接回':s.t>0?(cam?(s.t===1?'摊掌拨时间 · 食指看切面 · 握拳再抓球':'摊掌拨时间 · 收手暂停 · 捏合再抓球'):'拖动时间条倒回 · 上下拖沙盘看切面'):hold!=null||drag?'已抓住 · 抬手，再张开五指':cam?'看到手了 · 直接握拳，或捏合抓球':'按住亮球，提起再松开');
 $('status').textContent=show?'预设演示':cam?(ambig?'暂停':pausedHold?'等你接回':hold!=null?'已抓住':seen.length?seen.map(v=>poseText[v.pose]).join(' + '):'等待手入镜'):'触控体验';
 $('demo').textContent=show?'结束演示':'看演示';$('play').textContent=run?'暂停':s.t===1?'重放':s.t>0?'继续':'落球';$('section').textContent=s.cut==null?'划开沙盘':'合上切面';$('replay').disabled=!hasRecord;$('replay').value=Math.round(s.t*1000);
}
reset();requestAnimationFrame(paint);
})();


