/* Original illustrative sandbox. The section samples the same surface as the bowl.
   All grains are indexed by the timeline, never by wall-clock time. */
(() => {
  const TAU=Math.PI*2, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  function sequence(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
  const random=sequence(20381);
  const grains=Array.from({length:225},()=>[random()*TAU,random(),random(),random(),random(),random()]);
  let plate;
  function gradient(g,colors){colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
  function oval(c,x,y,w,h,fill){c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=fill;c.fill()}
  function line(c,x,y,X,Y,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  function halo(c,x,y,w,h,color){c.save();c.translate(x,y);c.scale(w,h);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');oval(c,0,0,1,1,g);c.restore()}
  function bed(c){c.beginPath();c.moveTo(203,300);c.lineTo(797,300);c.quadraticCurveTo(814,300,821,314);c.lineTo(888,448);c.quadraticCurveTo(899,470,872,470);c.lineTo(128,470);c.quadraticCurveTo(101,470,112,448);c.lineTo(179,314);c.quadraticCurveTo(186,300,203,300);c.closePath()}
  function background(){
    const r=sequence(729),a=document.createElement('canvas');a.width=1800;a.height=1080;const c=a.getContext('2d');c.scale(1.8,1.8);
    c.fillStyle=gradient(c.createLinearGradient(0,0,0,600),['#061326','#0b223c','#113251','#061324']);c.fillRect(0,0,1000,600);
    halo(c,455,304,675,290,'rgba(44,151,191,.29)');halo(c,850,143,330,246,'rgba(26,90,146,.26)');
    for(let i=0;i<430;i++){
      const x=r()*1000,y=r()*540,k=.22+r()**3*1.1;c.globalAlpha=.16+r()*.57;
      oval(c,x,y,k,k,i%4?'#c1e9ff':'#fff2d1');if(i%39===0){line(c,x-3,y,x+3,y,'#afd6ff',.6);line(c,x,y-3,x,y+3,'#afd6ff',.6)}
    }c.globalAlpha=1;
    c.save();c.translate(497,351);c.rotate(-.12);c.strokeStyle='rgba(133,201,234,.13)';c.lineWidth=.9;
    for(const [w,h] of [[551,178],[584,195]]){c.beginPath();c.ellipse(0,0,w,h,0,0,TAU);c.stroke()}c.restore();
    halo(c,500,526,502,70,'rgba(0,6,15,.94)');
    // Front face of an anodised metal tray, with a translucent mineral window.
    c.beginPath();c.moveTo(96,454);c.lineTo(904,454);c.lineTo(897,517);c.quadraticCurveTo(895,543,867,543);c.lineTo(133,543);c.quadraticCurveTo(105,543,103,517);c.closePath();
    c.fillStyle=gradient(c.createLinearGradient(96,0,904,0),['#6291aa','#18334d','#345b72','#1b344e','#739eb0']);c.fill();c.strokeStyle='#6c95a7';c.lineWidth=1;c.stroke();
    c.save();c.beginPath();c.roundRect(124,465,752,64,[0,0,14,14]);c.clip();
    c.fillStyle=gradient(c.createLinearGradient(0,465,0,529),['#6d412a','#a76c3e','#be8549','#935c38']);c.fillRect(124,465,752,64);
    for(let i=0;i<3600;i++){c.fillStyle=r()<.5?'rgba(53,28,25,.13)':'rgba(255,223,151,.22)';c.fillRect(124+r()*752,469+r()*60,.4+r()*1.9,.8+r())}
    for(let i=0;i<3;i++){c.fillStyle='rgba(219,242,255,.06)';c.beginPath();const x=[154,185,742][i];c.moveTo(x,530);c.lineTo(x+24,470);c.lineTo(x+46+i*12,470);c.lineTo(x+22+i*12,530);c.fill()}c.restore();
    for(let i=0;i<=44;i++){let x=148+16*i;line(c,x,525,x,525-(i%4?4:9),'#ffe4ad80',1)}
    c.save();c.translate(500,383);c.scale(1.037,1.115);c.translate(-500,-383);bed(c);c.fillStyle=gradient(c.createLinearGradient(0,290,0,485),['#7dacbb','#365d77','#23435a','#76a5b1']);c.fill();c.strokeStyle='#a2c6ce';c.lineWidth=1.2;c.stroke();c.restore();
    bed(c);c.strokeStyle='#122536';c.lineWidth=8;c.stroke();c.fillStyle=gradient(c.createLinearGradient(190,296,255,505),['#e5af68','#f0c580','#edbb72','#d89b53']);c.fill();
    c.save();bed(c);c.clip();halo(c,343,334,264,110,'rgba(255,239,173,.33)');
    for(let i=0;i<24000;i++){
      let x=104+r()*792,y=300+r()*172,w=.35+r()**3*2.2;c.fillStyle=['#66321029','#ffedbd66','#b7713333','#fff3ca66'][i%4];c.fillRect(x,y,w,.32+w*.3)
    }
    for(let i=0;i<190;i++){let x=130+r()*740,y=307+r()*157,w=.5+r()**3*3.1;oval(c,x+1,y+1,w,w*.45,'#7b422938');oval(c,x,y,w,w*.45,i%3?'#c88b4f':'#ffdc92');line(c,x-w*.6,y-.4,x,y-.6,'#fff0b6',.65)}
    bed(c);c.lineWidth=10;c.strokeStyle='rgba(106,53,22,.16)';c.stroke();c.restore();
    line(c,128,481,872,481,'#b2d5da',1.2);line(c,143,538,857,538,'#183a4a',1.4);
    for(const x of [114,886]){oval(c,x,501,4.8,4.8,'#1b384b');oval(c,x,500,3.1,3.1,'#92b4bb');line(c,x-1.6,500,x+1.6,500,'#344b57')}
    return a;
  }
  function marble(c,x,y){
    c.save();c.translate(x,y);const g=c.createRadialGradient(-12,-15,1,0,0,30);
    for(const [p,k] of [[0,'#ffffff'],[.23,'#e1f6ff'],[.51,'#9ab8cf'],[.73,'#506981'],[.84,'#354b65'],[.94,'#637f94'],[1,'#bed8e0']])g.addColorStop(p,k);
    oval(c,0,0,29,29,g);c.beginPath();c.arc(0,0,28.4,0,TAU);c.clip();
    c.beginPath();c.moveTo(-31,11);c.bezierCurveTo(-9,22,13,22,31,6);c.lineTo(32,32);c.lineTo(-31,32);c.closePath();c.fillStyle=gradient(c.createLinearGradient(0,10,0,30),['#ca8e4d22','#ffd397ae','#fff2d5']);c.fill();
    c.rotate(-.61);oval(c,-2,-19,10.5,3.9,'#ffffffcb');oval(c,11,-16,2,1.4,'#fff');c.beginPath();c.arc(0,0,26.7,3.24,5.94);c.strokeStyle='#e1faffba';c.lineWidth=1.3;c.stroke();c.restore()
  }
  window.paintScene=(c,s)=>{
    if(!plate)plate=background();c.save();c.drawImage(plate,0,0,1000,600);
    const x=s.x,y=s.y,t=clamp(s.t||0),p=clamp(s.power||0),impact=smooth((t-.4)/.18),settle=smooth((t-.58)/.38),R=(52+40*p)*(.5+.5*impact),D=impact*(21+29*p)*(1-.08*settle),rim=impact*(4+p*6);
    const height=u=>D*Math.max(0,1-u*u)**2-rim*Math.exp(-((u-1.02)**2)*37);
    const cut=s.cut!=null,dy=cut?clamp(s.cut,-1,1)*68:0,cy=390+dy;
    if(impact>0){
      c.save();bed(c);c.clip();c.translate(x,390);c.scale(R,R*.46);
      const g=c.createRadialGradient(0,0,0,0,0,1.52);
      for(const [k,v] of [[0,'#391d14ee'],[.32,'#6e371ecf'],[.49,'#b0642ed4'],[.59,'#d89445be'],[.68,'#ffe9a0e6'],[.74,'#f9c77b93'],[.82,'#924f2858'],[1,'#b46d3300']])g.addColorStop(k,v);
      c.globalAlpha=impact;oval(c,0,0,1.52,1.52,g);c.beginPath();c.arc(0,0,.98,0,TAU);c.clip();c.fillStyle=gradient(c.createLinearGradient(-.3,-1,.45,1),['#4f260dd0','#7c38121a','#ffd789ab']);c.fillRect(-1,-1,2,2);c.restore();
      c.save();bed(c);c.clip();c.globalAlpha=impact;
      for(const [a,q,m,k] of grains){const u=.83+.48*q,xx=x+Math.cos(a)*R*u,yy=390+Math.sin(a)*R*u*.46;oval(c,xx,yy,.5+2*m,.6+m,k>.55?'#fff0a986':'#78432161')}
      c.restore();
    }
    const gap=clamp((361-y)/275);halo(c,x+gap*12,390,39+19*gap,13+10*gap,'rgba(59,28,18,'+(.66-.36*gap)+')');
    if(y<350){c.save();c.setLineDash([2,7]);line(c,x,y+33,x,387,'#fff5c877',1.4);c.restore();c.beginPath();c.ellipse(x,390,31,10,0,0,TAU);c.strokeStyle='#fff6cbcb';c.lineWidth=1.35;c.stroke()}
    c.save();if(impact&&!cut){c.beginPath();c.rect(0,0,1000,390+D*.63);c.clip()}marble(c,x,y);c.restore();
    if(cut){
      const edge=i=>cy+height(Math.hypot(i-x,dy/.46)/R);c.save();c.beginPath();c.moveTo(140,edge(140));for(let i=142;i<=860;i+=2)c.lineTo(i,edge(i));c.lineTo(860,529);c.lineTo(140,529);c.closePath();c.clip();
      c.fillStyle=gradient(c.createLinearGradient(0,cy-8,0,530),['#315565','#163749','#102737']);c.fillRect(140,cy-15,720,550-cy);
      for(let i=150;i<=850;i+=25)line(c,i,cy-12,i,530,'#8bccdb1a');for(let j=cy+12;j<530;j+=12)line(c,140,j,860,j,'#8bccdb1a');c.restore();
      c.save();c.setLineDash([6,6]);line(c,140,cy,860,cy,'#eaffff99',1.4);c.restore();
      if(Math.abs(dy)<29*.46&&y+29>=cy-15){let rr=Math.sqrt(29*29-(dy/.46)**2);oval(c,x,y,rr,rr,'#bed7df');oval(c,x,y,rr*.89,rr*.89,'#6d8e9e')}
      c.beginPath();c.moveTo(140,edge(140));for(let i=142;i<=860;i+=2)c.lineTo(i,edge(i));c.strokeStyle='#135363';c.lineWidth=5;c.stroke();c.strokeStyle='#7dfff0';c.lineWidth=2.5;c.stroke();
    }
    if(t>.4&&t<.995){
      for(const [a,v,b,m,h,k] of grains){
        const u=(t-.4-.055*b)/(.16+.375*m);if(u<0||u>1)continue;
        const dist=(R*.33+u*(34+v*(66+78*p))),xx=x+Math.cos(a)*dist,z=Math.sin(a)*dist*.42,yy=390+z-4*u*(1-u)*(20+(46+85*p)*h*h),size=(.5+b*1.9)*(1-.38*u);
        if(cut&&z>dy&&yy>cy)continue;
        c.globalAlpha=clamp((1-u)*5);oval(c,xx,yy,size,size*.85,k>.48?'#ffdc89':'#d6924d');if(size>1.45)oval(c,xx-.4,yy-.7,size*.68,size*.33,'#fff2c7')
      }
    }
    c.restore();
  };
})();
