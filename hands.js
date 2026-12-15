// Local-only front camera input. Detector and model come from the host page.
(() => {
  'use strict';
  const clip = n => Math.max(0, Math.min(1, n));
  const center = (...points) => ({
    x: points.reduce((v,p) => v+p.x,0)/points.length,
    y: points.reduce((v,p) => v+p.y,0)/points.length
  });
  const palm = p => center(p[0],p[5],p[9],p[13],p[17]);
  let sequence = 0;
  window.startHands = async function startHands(video, onFrame, onError, signal) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('当前页面无法访问前摄，请用支持摄像头的安全页面打开。');
    let stream, detector, raf=0, stopped=false, lastVideoTime=-1, lastFrame=0, tracks=[];
    const stop = () => {
      if (stopped) return;
      stopped=true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pagehide',stop);signal?.removeEventListener('abort',stop);
      for (const track of stream?.getTracks() || []) {
        track.onended=null;
        track.stop();
      }
      if (video.srcObject===stream) {video.pause();video.srcObject=null;}
      detector?.close?.(); detector=null; tracks=[];
    };
    const fail = err => {
      if (stopped) return;
      stop(); onFrame([],true); onError?.(err);
    };
    window.addEventListener('pagehide',stop);signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted){stop();return stop;}
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
        facingMode:{ideal:'user'}, width:{ideal:960}, height:{ideal:540}, frameRate:{ideal:30,max:30}
      }});
      if (stopped) {stream.getTracks().forEach(t=>t.stop());return stop;}
      const camera=stream.getVideoTracks()[0];
      // Desktop webcams often have no facingMode metadata. Never use a known rear camera.
      if (!camera || ['environment','left','right'].includes(camera.getSettings?.().facingMode)) throw new Error('没有可用的前置摄像头。');
      video.muted=true;video.playsInline=true;video.srcObject=stream;
      await video.play();
      if(!stopped)video.hidden=false;
      if(stopped) return stop;
      detector=await window.makeDetector();
      if(stopped) {detector?.close?.();return stop;}
      camera.onended=()=>fail(new Error('摄像头已断开。'));
      if (camera.readyState==='ended') throw new Error('摄像头已断开。');
    } catch(err) {stop();throw err;}

    function interpret(result,now) {
      const ratio=video.videoWidth/video.videoHeight;
      const dist=(a,b)=>Math.hypot((a.x-b.x)*ratio,a.y-b.y);
      const hands=[];
      for (let i=0;i<(result.landmarks?.length||0);i++) {
        const raw=result.landmarks[i];
        if (raw.length!==21 || raw.some(p=>!Number.isFinite(p.x+p.y))) continue;
        const p=raw.map(v=>({x:1-v.x,y:v.y}));
        const span=Math.max(dist(p[0],p[9]),dist(p[5],p[17])*.90);
        if (span<.032) continue;
        const label=(result.handedness || result.handednesses)?.[i]?.[0];
        hands.push({p,span,side:label?.score>.79?label.categoryName:null});
      }
      tracks=tracks.filter(t=>now-t.at<1150);
      const pause=()=>{for(const t of tracks){t.pose='unknown';t.count=0;t.gap=true;}onFrame([],hands.length>1);};
      if (!hands.length) {for(const t of tracks){t.pose='unknown';t.count=0;t.gap=true;}onFrame([],false);return;}
      if (hands.length===2) {
        const [a,b]=hands, avg=(a.span+b.span)/2;
        if(dist(a.p[0],b.p[0])<.62*avg || dist(palm(a.p),palm(b.p))<.59*avg) return pause();
      }
      // Assign jointly: detection order is not an identity. Wrist motion dominates.
      const cost=(h,t)=>{
        const scale=(h.span+t.span)/2;
        const travel=dist(h.p[0],t.wrist)/scale;
        const opposite=h.side && t.side && h.side!==t.side;
        return travel + (opposite ? (hands.length===1 && tracks.length===1 ? .30 : 2.4) : 0) + Math.abs(Math.log(h.span/t.span))*.35;
      };
      const possibilities=[];
      function choose(i,assigned,sum) {
        if(i===hands.length){possibilities.push({assigned,sum});return;}
        for(const t of tracks)if(!assigned.includes(t))choose(i+1,[...assigned,t],sum+cost(hands[i],t));
        if(tracks.length+assigned.filter(x=>!x).length<2)choose(i+1,[...assigned,null],sum+2.1);
      }
      let owners;
      if(hands.length===1 && tracks.length<=1){
        // A new track is not a competing second hand. Never signal a crossing here.
        const t=tracks[0],h=hands[0];
        const moved=t?cost(h,t):Infinity;
        if(t && moved<2.85 && !(t.side && h.side && t.side!==h.side && moved>1.28))owners=[t];
        else {tracks=[];owners=[null]}
      }else{
        choose(0,[],0);possibilities.sort((a,b)=>a.sum-b.sum);
        if(!possibilities.length || (tracks.length && possibilities.length>1 && possibilities[1].sum-possibilities[0].sum<.28))return pause();
        owners=possibilities[0].assigned;
        if(owners.some((t,i)=>t && cost(hands[i],t)>2.65))return pause();
      }
      for(const t of tracks) if(!owners.includes(t)){t.pose='unknown';t.count=0;t.gap=true;}
      const out=hands.map(({p,span,side},i)=>{
        let t=owners[i];
        if(!t){t={id:++sequence,pose:'unknown',count:0,gap:true};tracks.push(t);}
        if(now-t.at>500) {t.gap=true;t.pose='unknown';t.count=0;}
        const pinch=dist(p[4],p[8])/span;
        const extended=tip=>dist(p[tip],p[0])>dist(p[tip-2],p[0])*1.14 && dist(p[tip],p[tip-3])>dist(p[tip-2],p[tip-3])*1.32;
        const index=extended(8),others=[12,16,20].filter(extended).length;
        const folded=[8,12,16,20].filter(i=>dist(p[i],p[0])<dist(p[i-2],p[0])*1.04 && dist(p[i],p[i-3])<span*.75).length;
        const outside=i=>p[i].x<.012||p[i].x>.988||p[i].y<.012||p[i].y>.988;
        const cropped=[8,12,16,20].filter(outside).length;
        const edge=[0,5,9,13,17].filter(outside).length>=2 || cropped>=3;
        // A straight index over curled fingers is a pointer, even when its projection
        // passes near the thumb. Measure the whole finger, not just its tip gap.
        const straight=tip=>{
          const len=dist(p[tip-3],p[tip-2])+dist(p[tip-2],p[tip-1])+dist(p[tip-1],p[tip]);
          return len>.30*span && dist(p[tip-3],p[tip])>len*.90;
        };
        const longIndex=straight(8)&&dist(p[8],p[5])>span*.43&&dist(p[8],p[0])>1.065*dist(p[6],p[0]);
        const peers=[12,16,20].filter(i=>straight(i)&&dist(p[i],p[i-3])>span*.38).length;
        const projects=dist(p[8],p[0])>Math.max(dist(p[12],p[0]),dist(p[16],p[0]),dist(p[20],p[0]))+span*.27;
        const pointer=longIndex && index && projects && others===0 && pinch>.17 && !outside(8) && dist(p[8],p[5])>span*.70;
        const fingers=Number(index)+others;
        const flat=longIndex&&peers===3&&fingers===4&&folded===0;
        const compact=folded>=2 && fingers===0 && !longIndex && peers<=1;
        const palmVisible=!edge && ((fingers>=3&&folded<=1&&pinch>=.58)||(flat&&pinch>.38));
        let next='unknown';
        if(!edge){
          if(pointer)next='point';
          else if(((folded>=3 && !index && others<=1)||compact) && cropped===0)next='fist';
          else if(!outside(4)&&!outside(8)&&(pinch<(flat ? .31 : .48)||(t.pose==='pinch'&&pinch<.66)))next='pinch';
          else if(palmVisible)next='palm';
          else if(pinch>=.58 && !outside(8)){
            if(index && others===0)next='point';
            else if(fingers>0 || pinch>.78)next='open';
          }
        }
        if(next!==t.candidate){t.candidate=next;t.count=0;}
        t.count++;
        // Suppress tentative releases instead of moving the ball with spreading fingers.
        const pending=next!==t.pose && t.count<2;
        if(!pending)t.pose=next;
        const pose=pending?'unknown':t.pose;
        const move=t.gap?1:Math.max(dist(p[8],t.p[8]),dist(p[4],t.p[4]))/span;
        const a=t.gap?1:Math.min(.91,.38+move*1.65);
        const points=p.map((v,j)=>({x:clip(t.gap?v.x:t.p[j].x*(1-a)+v.x*a),y:clip(t.gap?v.y:t.p[j].y*(1-a)+v.y*a)}));
        Object.assign(t,{at:now,wrist:p[0],span,side:side||t.side,p:points,gap:false});
        const base=palm(points);
        const aim=pose==='fist'?base:pose==='point'?points[8]:pose==='palm'?palm(points):center(points[4],points[8]);
        return {base,edge,span,ratio,folded,fingers,palmVisible,side:t.side,gap:pinch,id:t.id,x:aim.x,y:aim.y,pose,points};
      });
      onFrame(out,false);
    }
    function tick(){
      if(stopped)return;
      try {
        const now=performance.now();
        if(video.readyState>=2 && video.videoHeight && video.currentTime!==lastVideoTime && now-lastFrame>=30){
          lastVideoTime=video.currentTime;lastFrame=now;
          interpret(detector.detectForVideo(video,now),now);
        } else if(now-lastFrame>320 && tracks.length) {
          for(const t of tracks){t.pose='unknown';t.gap=true;t.count=0;}
          onFrame([],false);lastFrame=now;
        }
      } catch(e){fail(e);return;}
      if(!stopped)raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);return stop;
  };
})();

