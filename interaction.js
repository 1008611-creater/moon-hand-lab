(()=>{
'use strict';
const $=id=>document.getElementById(id),cv=document.querySelector('canvas'),c=cv.getContext('2d'),video=document.querySelector('video'),dialog=document.querySelector('dialog');
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),mix=(a,b,k)=>a+(b-a)*clamp(k),smooth=k=>clamp(k)**2*(3-2*clamp(k));
let nextPaint=0,fistHeld=false,anchor,pendingCam,s,run,origin,hasRecord,drag,hold,pausedHold,palm,point,seen=[],ambig=false,cameraStop,epoch=0,loading=false,show=0,prev=0,lastPaint=0,ctx,notice='',noteEnd=0;
function sound(freq,duration=.09){if(!ctx||ctx.state!=='running')return;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*.42,ctx.currentTime+duration);g.gain.setValueAtTime(.12,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+duration)}
function unlock(){try{ctx??=new AudioContext();ctx.resume().catch(()=>{})}catch{}}
document.addEventListener('pointerdown',unlock);
function reset(){cancelCarry();seen=[];s={x:500,y:230,t:0,power:.55,cut:null};origin=230;hasRecord=run=pausedHold=ambig=false;hold=drag=palm=point=null;show=noteEnd=0;prev=performance.now()}
function msg(text){notice=text;noteEnd=performance.now()+1700}
function grab(x,y){s.x=clamp(x,300,700);s.y=clamp(y,115,328);s.t=0;s.cut=null;hasRecord=false;run=false;origin=s.y;s.power=(328-origin)/213}
function drop(){if(s.t>0)return;cancelCarry();origin=s.y;s.power=clamp((328-origin)/213);hasRecord=run=true;hold=drag=null;pausedHold=false;prev=performance.now()}
function sample(t){s.t=clamp(t);const k=clamp((s.t-.4)/.18);s.y=s.t<.4?mix(origin,361,(s.t/.4)**2):361+(24+29*s.power)*(1-(1-k)**2)-6*smooth((s.t-.58)/.32);if(s.t===0){s.cut=null;point=null}}
function scrub(t){run=false;sample(t)}
function cutAt(y){if(!hasRecord||s.t===0)return;s.cut=clamp((y-390)/68,-1,1)}
function near(h){return Math.hypot(h.x-s.x,h.y-s.y)<102}
// Times are in milliseconds. Movement distances use the stage's 1000 x 600 units.
const sensitivity={minSpan:.075,keepSpan:.060,grace:420,steady:900,stillRadius:16,travelX:1.22,travelY:1.85};
const closes=h=>h.pose==='fist'||h.pose==='pinch';
const clearHand=h=>h&&!h.edge&&h.span>=sensitivity.minSpan;
const openHand=h=>h.pose==='palm'||(h.pose==='open'&&h.fingers>=2&&h.folded<=1&&h.gap>.66);
// Weight the wrist so turning or opening the fingers does not move the ball.
const pos=h=>({x:mix(h.base.x,h.points[0].x,.64)*1000,y:mix(h.base.y,h.points[0].y,.64)*600});
let trace=[],traceAt=-Infinity,resume=null,farReturn=null,stalled=false,pointingUntil=0,liftStart=null,steady=null,lifting=false,lastSeenAt=0,lastBase=null,recoverId=null,hardPause=false,dropProgress=0;
function cancelCarry(){
 trace=[];traceAt=-Infinity;resume=farReturn=null;pointingUntil=0;liftStart=steady=recoverId=lastBase=null;dropProgress=0;lifting=hardPause=pausedHold=false;hold=null;
}
function take(h,start=null){
 const p=pos(h);resume=farReturn=null;lifting=!!start;fistHeld=h.pose==='fist';
 anchor={x:start?.x??p.x,y:start?.y??p.y,bx:s.x,by:s.y};
 hold=h.id;pausedHold=hardPause=false;lastSeenAt=performance.now();lastBase=p;
 dropProgress=0;steady=liftStart=recoverId=palm=point=null;sound(760);grab(s.x,s.y);
}
function pauseCarry(hard=false){
 if(hold!=null){pausedHold=true;hardPause=hardPause||hard}
 palm=point=liftStart=null;
 if(hard)farReturn=resume=null;
 if(hard||!lifting){steady=null;dropProgress=0}
 else if(steady)steady.gap=true;
}
function moveBall(h){
 const p=pos(h);
 let x=anchor.bx+(p.x-anchor.x)*sensitivity.travelX,y=anchor.by+(p.y-anchor.y)*sensitivity.travelY;
 if(resume){
  const t=(performance.now()-resume.at)/160;
  const k=smooth((t-.35)/.65);
  x=mix(resume.fromX,x,k);y=mix(resume.fromY,y,k);
  if(k>=1)resume=null;
 }
 grab(Math.abs(x-s.x)>3?x:s.x,Math.abs(y-s.y)>3?y:s.y);
 if(x<300||x>700){anchor.x=p.x;anchor.bx=s.x}
 if(y<115||y>328){anchor.y=p.y;anchor.by=s.y}
}
function tryLift(h,now){
 if(!clearHand(h)||(!openHand(h)&&!h.palmVisible)||seen.length!==1){liftStart=null;return false}
 const p=pos(h),lateral=liftStart?Math.abs(p.x-liftStart.x)*clamp(h.ratio*.6,.36,1.15):0;
 if(!liftStart||liftStart.id!==h.id||now-liftStart.at>1300||p.y>liftStart.y||lateral>68){
  liftStart={...p,id:h.id,at:now};return false;
 }
 const rise=liftStart.y-p.y;
 if(!openHand(h)||rise<clamp(h.span*125,18,29)||rise<lateral*.78)return false;
 if(s.t>0)sample(0);
 take(h,liftStart);moveBall(h);return true;
}
function carry(h,now){
 const p=pos(h);
 if(closes(h)){
  lifting=false;steady=null;dropProgress=0;
  if(h.pose==='fist')fistHeld=true;
  moveBall(h);
 }else if(lifting){
  if(!openHand(h)&&!h.palmVisible){
   if(steady)steady.gap=true;
   if(steady&&now-steady.last>sensitivity.grace){steady=null;dropProgress=0}
   return;
  }
  moveBall(h);
  // Use camera-height units so the same physical wobble counts equally in portrait.
  const sx=clamp(h.ratio*.6,.36,1.15),distance=(a,b)=>Math.hypot((p.x-a)*sx,p.y-b);
  const d=steady?distance(steady.x,steady.y):Infinity;
  // A single noisy estimate pauses the ring. Two moving frames change the target.
  if(steady&&d>sensitivity.stillRadius&&d<sensitivity.stillRadius*2&&!steady.moving){
   steady.moving=steady.gap=true;return;
  }
  if(!steady||d>sensitivity.stillRadius||now-steady.last>sensitivity.grace){
   steady={...p,elapsed:0,last:now,count:0};
  }
  // Center the stillness target on the first few observations, not a single
  // noisy landing frame. Then lock it so a slow, deliberate drift still counts.
  if(steady.count<4){
   steady.x=mix(steady.x,p.x,1/(steady.count+1));
   steady.y=mix(steady.y,p.y,1/(steady.count+1));
  }
  steady.moving=false;
  // Count only a stable, observed return. An intermittent stream can still
  // complete the ring, but missing frames never trigger a release by themselves.
  const elapsed=now-steady.last,confirm=steady.missed&&steady.elapsed<sensitivity.steady;
  if(!steady.gap)steady.elapsed+=steady.missed?(elapsed<=240&&openHand(h)?elapsed*.5:0):Math.min(220,elapsed);
  steady.missed=false;
  steady.last=now;steady.gap=false;steady.count++;
  dropProgress=clamp(steady.elapsed/sensitivity.steady);
  if(!confirm&&dropProgress>=1&&steady.count>=4&&openHand(h))drop();
 }else if(h.pose==='palm'||(!fistHeld&&['point','open'].includes(h.pose))||
          (fistHeld&&h.pose==='open'&&h.folded===0&&h.gap>.82))drop();
}
function frame(hands,conflict,info){
 if(show||dialog.open)return;
 const now=performance.now();
 stalled=!!info?.stalled;
 seen=hands.map(h=>({...h,x:h.x*1000,y:h.y*600}));ambig=!!conflict;
 if(conflict||info?.reset||stalled){
  pauseCarry(true);recoverId=null;trace=[];resume=null;return;
 }
 if(!seen.length){
  // Keep the last good baseline during a short camera miss. No inferred gesture,
  // elapsed release time, replay advance or automatic handoff is allowed here.
  if(hold!=null){
   pausedHold=true;
   if(steady)steady.missed=true;
   if(now-lastSeenAt>sensitivity.grace)pauseCarry(true);
  }
  if(now-traceAt>sensitivity.grace){liftStart=palm=point=recoverId=null;trace=[]}
  return;
 }
 trace=seen;traceAt=now;
 if(drag||run){liftStart=null;return}
 if(hold!=null){
  const active=seen.find(v=>v.id===hold);
  if(!pausedHold&&(!active||active.edge||active.span<sensitivity.keepSpan||now-lastSeenAt>sensitivity.grace))pauseCarry(!active||now-lastSeenAt>sensitivity.grace);
  const checking=farReturn&&active&&now-farReturn.at<=240;
  if(!active||(!checking&&now-lastSeenAt>sensitivity.grace))hardPause=true;
  if(pausedHold){
   const p=active&&pos(active);
   const sx=active?clamp(active.ratio*.60,.34,1.18):1;
   const nearLast=p&&lastBase&&Math.hypot((p.x-lastBase.x)*sx,p.y-lastBase.y)<clamp(active.span*1040,99,205);
   const visible=active&&!active.edge&&active.span>=sensitivity.keepSpan;
   const inTime=now-lastSeenAt<=sensitivity.grace;
   const confirmed=checking&&Math.hypot((p.x-farReturn.x)*sx,p.y-farReturn.y)<clamp(active.span*780,65,138);
   if(!hardPause&&visible&&!nearLast&&!confirmed&&inTime){
    // A fast move can cross two palm widths in one missed frame. Confirm the
    // same track in its new position before transporting the ball there.
    farReturn={...p,at:now};return;
   }
   if(!hardPause&&visible&&((nearLast&&inTime)||confirmed)){
    farReturn=null;
    // Preserve displacement across the gap, but blend it in rather than jumping.
    if(!resume)resume={at:now,fromX:s.x,fromY:s.y};
    pausedHold=false;
   }else{
    const h=active||(seen.length===1?seen[0]:null);
    if(!clearHand(h))return;
    if(openHand(h))recoverId=h.id;
    if(closes(h)&&(h.id===hold||h.id===recoverId))take(h);
    else tryLift(h,now);
    return;
   }
  }
  lastSeenAt=now;lastBase=pos(active);carry(active,now);return;
 }
 const single=seen.length===1?seen[0]:null;
 // While cutting, a brief foreshortened index should not restart the experiment.
 if(hasRecord&&seen.some(v=>v.pose==='point'))pointingUntil=now+220;
 if(hasRecord&&single&&closes(single)&&now<pointingUntil)return;
 if((s.t===0||s.t===1)&&tryLift(single,now))return;
 if(s.t===0){
  const h=seen.find(v=>clearHand(v)&&closes(v));
  if(h){take(h);return}
  if(!hasRecord)return;
 }
 if(clearHand(single)&&closes(single)&&(s.t===1||(single.pose==='pinch'&&single.folded<3))){
  sample(0);take(single);return;
 }
 const a=seen.find(v=>clearHand(v)&&v.pose==='palm'&&v.id!==point?.id);
 const b=seen.find(v=>clearHand(v)&&v.pose==='point'&&v.id!==palm?.id);
 if(!a)palm=null;if(!b)point=null;
 if(a){
  if(!palm||palm.id!==a.id)palm={id:a.id,x:a.x,active:false};
  const dx=a.x-palm.x;
  if(Math.abs(dx)>(palm.active?5:24)){
   palm.x=a.x;
   if(Math.abs(dx)<205){palm.active=true;liftStart=null;scrub(s.t+dx/270)}
  }
  if(s.t===0)return;
 }
 if(s.t>0&&b&&b.x>15&&b.x<985&&b.y>15&&b.y<585){
  if(!point||point.id!==b.id){point={id:b.id,y:b.y,cut:s.cut??0};s.cut=point.cut}
  const d=b.y-point.y;if(Math.abs(d)>3)s.cut=clamp(point.cut+d/115,-1,1);
 }
}

function stopCam(){stalled=false;cancelCarry();epoch++;pendingCam?.abort();pendingCam=null;cameraStop?.();cameraStop=null;for(const t of video.srcObject?.getTracks()||[])t.stop();video.srcObject=null;video.hidden=true;seen=[];loading=ambig=pausedHold=false;hold=palm=point=null;$('camera').textContent='开启前摄'}
function error(e){stopCam();$('notice').textContent=e.name==='NotAllowedError'?'没有获得相机权限，仍可用鼠标或触屏。':('前摄暂不可用。'+String(e.message||'请切换浏览器').slice(0,115));if(!dialog.open)dialog.showModal()}
$('camera').onclick=async()=>{if(cameraStop||loading){stopCam();return}show=0;pendingCam=new AbortController();const n=++epoch;loading=true;$('camera').textContent='取消开启';$('notice').textContent='';try{let off=await window.startHands(video,(h,b,info)=>{if(epoch===n)frame(h,b,info)},e=>{if(epoch===n)error(e)},pendingCam.signal,()=>hasRecord?2:1);if(n!==epoch||document.hidden){off();return}cameraStop=off;
 // The detector was registered after the first paint loop. Run it first from
 // now on so this refresh shows the newest position, even on a slow phone.
 if(nextPaint){cancelAnimationFrame(nextPaint);nextPaint=requestAnimationFrame(paint)}
 video.hidden=false;loading=false;$('camera').textContent='关闭前摄'}catch(e){if(n===epoch)error(e)}};
window.addEventListener('pagehide',stopCam);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam()});
$('help').onclick=()=>{pauseCarry(true);dialog.showModal()};$('closeHelp').onclick=()=>dialog.close();$('reset').onclick=reset;
$('demo').onclick=()=>{if(show){reset();return}reset();show=performance.now()};
$('play').onclick=()=>{show=0;if(run){run=false;return}if(s.t>=1)sample(0);if(!s.t)drop();else{run=true;prev=performance.now()}};
$('section').onclick=()=>{show=0;if(!hasRecord||!s.t){msg('先松开球，让它落入沙盘');return}run=false;s.cut=s.cut==null?0:null;point=null};
$('replay').oninput=e=>{show=0;liftStart=palm=point=null;scrub(+e.target.value/1000)};
function xy(e){const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*600/r.height]}
cv.onpointerdown=e=>{if(drag||run)return;show=0;const [x,y]=xy(e);if(!s.t&&!near({x,y})){msg('从亮球上按住，再往上提');return}cv.setPointerCapture(e.pointerId);cancelCarry();drag={id:e.pointerId,ball:s.t===0,x,y,ox:s.x,oy:s.y};if(drag.ball)sound(760);else cutAt(y)};
cv.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const [x,y]=xy(e);if(drag.ball)grab(drag.ox+x-drag.x,drag.oy+y-drag.y);else cutAt(y)};
cv.onpointerup=e=>{if(e.pointerId!==drag?.id)return;if(drag.ball)drop();drag=null};cv.onpointercancel=()=>{drag=null};
function demo(t){
 run=false;hasRecord=false;s.cut=null;s.x=500;
 if(t<3){grab(500,260-100*smooth(t/2.1));return t<2.1?'摊开手掌，向上托':'手停稳，等圆环走满'}
 origin=160;s.power=(328-origin)/213;hasRecord=true;
 if(t<5){sample((t-3)/1.52);return '球落下了'}
 if(t<7){sample(1-.41*smooth((t-5)/2));return '手掌向左拨，倒回撞击瞬间'}
 if(t<10){sample(.59);s.cut=.8-.8*smooth((t-7)/3);return '伸出食指，上下划开沙盘'}
 if(t<12){sample(.59+.32*smooth((t-10)/2));s.cut=0;return '手掌向右拨，继续回放'}
 if(t<14){sample(.91*(1-smooth((t-12)/2)));s.cut=0;return '倒回落球前'}
 if(t<15){grab(500,160+68*smooth(t-14));return '还可以握拳抓住，张手放球'}
 show=0;msg(cameraStop?'轮到你了，摊掌向上托':'点「开启前摄」试试');return '';
}
function countdown(progress){
 c.save();c.lineCap='round';ring(s.x,s.y,47,'#092533c9');
 c.beginPath();c.arc(s.x,s.y,47,-Math.PI/2,-Math.PI/2+Math.PI*2*progress);
 c.strokeStyle='#ffdc87';c.lineWidth=7;c.stroke();c.restore();
}
function upCue(x,y){
 c.save();c.translate(x,y);c.lineJoin=c.lineCap='round';c.strokeStyle='#a4ffe1';c.lineWidth=4;
 c.beginPath();c.moveTo(0,16);c.lineTo(0,-13);c.moveTo(-11,-2);c.lineTo(0,-14);c.lineTo(11,-2);c.stroke();c.restore();
}
function ring(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=2.4;c.stroke()}
function drawHand(h,alpha=1){const color=h.pose==='point'?'#ffd98a':'#98ffe2';c.save();c.lineJoin=c.lineCap='round';c.globalAlpha=.52*alpha;for(const seq of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){c.beginPath();for(const i of seq)c.lineTo(h.points[i].x*1000,h.points[i].y*600);c.strokeStyle=color;c.lineWidth=5;c.stroke()}c.globalAlpha=alpha;ring(h.x,h.y,14,color);c.restore()}
function ghost(t){
 function cue(x,y,label,color){c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle='#071c2cda';c.lineWidth=1.6;c.beginPath();c.roundRect(-36,-16,72,32,16);c.fill();c.stroke();c.fillStyle=color;c.font='600 15px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(label,0,0);c.restore()}
 if(t<3){cue(s.x,s.y+79,'手掌','#9af9da');if(t<2.1)upCue(s.x+72,s.y);else countdown(clamp((t-2.1)/.9))}else if(t>=14)cue(s.x+95,s.y,'握拳','#9af9da');
 else if(t>=5){let x=370-140*smooth((t-5)/2)+110*smooth((t-10)/2)-160*smooth((t-12)/2);cue(x,199,'掌心','#9af9da');if(t>=7&&t<12)cue(853,390+68*s.cut,'食指','#ffe09c')}
}
function hintFor(aim,cam,now){
 if(now<noteEnd)return notice;
 if(loading)return video.hidden?'请允许使用前摄':'正在准备手势识别…';
 if(run)return '观察小球撞击沙面';
 if(drag)return drag.ball?'松手放球':'上下拖动切面';
 if(!cam)return s.t>0?'拖动时间条回看撞击':'开启前摄玩手势，或按住球往上拖';
 if(stalled)return '前摄画面停住了，试试重新开启前摄';
 if(ambig)return '两只手分开一点';
 if(!seen.length)return pausedHold?'球已停住，把手放回镜头中间':'张开一只手，手心朝镜头';
 if(aim.edge)return '手往画面中间移一点';
 if(aim.span<(hold!=null&&!pausedHold?sensitivity.keepSpan:sensitivity.minSpan))return '手靠近镜头一点';
 if(pausedHold)return '摊开手掌，再往上托一次';
 if(hold!=null){
  if(!lifting)return '抬高手，张开五指放球';
  if(!openHand(aim))return '保持手掌张开';
  return dropProgress>.12?'圆环走满就落球':'停稳手掌就能放球';
 }
 if(s.t===1)return '向上托再玩一次，向左拨回放';
 if(s.t>0)return point?'上下移动食指，查看切面':'左右拨回放，伸食指看切面';
 if(hasRecord)return '向右拨回放，向上托再试';
 if(seen.length>1)return '先用一只手托球';
 return openHand(aim)?'手掌往上托 ↑':'摊开手掌，或直接握拳';
}
function label(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value}
const poseText={fist:'握拳',pinch:'捏合',point:'食指',palm:'手掌',open:'手掌',unknown:'已看到手'};
function paint(now){
 nextPaint=requestAnimationFrame(paint);if(now-lastPaint<(cameraStop?31:16))return;lastPaint=now;
 let help='';if(show)help=demo((now-show)/1000);else if(run){
  const old=s.t;sample(s.t+Math.min(100,Math.max(0,now-prev))/1520);if(old<.4&&s.t>=.4)sound(130,.23);if(s.t===1)run=false;
 }
 prev=now;
 c.setTransform(1.5,0,0,1.5,0,0);paintScene(c,s);if(!s.t)ring(s.x,s.y,38+2*Math.sin(now/320),hold!=null?'#8dffe1':'#ffecbbaf');if(s.cut!=null)for(const x of [140,860])ring(x,390+s.cut*68,9,'#a1ffef');if(show)ghost((now-show)/1000);
 const cam=!!cameraStop,aim=seen.find(h=>h.id===hold)||seen[0];
 const age=now-traceAt;
 const fading=cam&&!show&&!ambig&&!seen.length&&trace.length&&age<320;
 const alpha=fading?1-smooth((age-105)/215):cam&&seen.length?1-smooth((age-225)/195):1;
 const lastAim=fading&&!hardPause&&now-lastSeenAt<320?trace.find(h=>h.id===hold):null;
 if(!show){
  if(seen.length)seen.forEach(h=>drawHand(h,alpha));
  else if(fading)trace.forEach(h=>drawHand(h,alpha));
 }
 const bridging=pausedHold&&!hardPause&&hold!=null&&now-lastSeenAt<320;
 const attached=lastAim||((!pausedHold||bridging)&&hold!=null&&aim?.id===hold?aim:null);
 const lineAlpha=bridging?Math.min(alpha,1-smooth((now-lastSeenAt-105)/215)):alpha;
 if(cam&&!show&&!s.t&&!drag){
  if(attached){
   c.save();c.globalAlpha=lineAlpha;c.beginPath();c.moveTo(attached.x,attached.y);c.lineTo(s.x,s.y);c.strokeStyle='#91ffcfcc';c.lineWidth=2;c.setLineDash([5,7]);c.stroke();c.restore();
   c.save();c.globalAlpha=lineAlpha;ring(s.x,s.y,43,'#94ffd9');ring(attached.x,attached.y,22,'#94ffd9');c.restore();
   if(lifting)countdown(dropProgress);
  }else if(hold==null&&seen.length===1&&openHand(aim)&&clearHand(aim))upCue(s.x+68,s.y);
 }
 const noSignal=cam&&!seen.length&&!ambig&&!run;
 const briefGap=cam&&!show&&!ambig&&!run&&!drag&&((noSignal&&!hardPause&&trace.length&&age<320)||(bridging&&now-lastSeenAt<180));
 $('hint').classList.toggle('low',s.y<186);
 if(!briefGap){
  label('hint',help||hintFor(aim,cam,now));
  label('status',show?'预设演示':loading?'准备中':!cam?'触控':stalled?'前摄暂停':ambig?'暂停':pausedHold?'等你接回':hold!=null?(lifting?'托住了':'已抓住'):noSignal?'等待入镜':seen.map(v=>poseText[v.pose]).join(' + '));
 }
 label('demo',show?'结束演示':'看演示');label('play',run?'暂停':s.t===1?'重放':s.t>0?'继续':'落球');label('section',s.cut==null?'划开沙盘':'合上切面');
 const replay=$('replay');replay.disabled=!hasRecord;const value=String(Math.round(s.t*1000));if(replay.value!==value)replay.value=value;
}
reset();requestAnimationFrame(paint);
})();


