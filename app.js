(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const smooth=v=>v*v*(3-2*v);
  const {sin,cos,PI}=Math;
  const canvas=$('drawing'), mini=$('mini');
  let scene,track,mode='edit',distance=0,elapsed=0,blend=0,clock=0;
  let drawing=null,stroke=[],history=[],code='',invitation='',route=[],lastTime=0,lastPaint=-999,dirty=true;
  const shareBox=$('share-box'),shareURL=$('share-url');
  let audioOn=true,sound=null,lastTie=0,toastTimer=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  // Some mobile browsers suppress the synthetic mouse click after a pen drag.
  // Handle a tap ending on the same button and cancel only its duplicate click.
  document.addEventListener('touchend',e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled||e.touches.length||!e.cancelable)return;
    const p=e.changedTouches[0],hit=document.elementFromPoint(p.clientX,p.clientY);
    if(hit?.closest('button')!==button)return;
    e.preventDefault();button.click();
  },{passive:false});
  // The same side elevation drives the editor line, the rails and the ride map.
  function hills(list){
    const line=[];
    for(let i=1;i<list.length;i++){
      const [x,y]=list[i-1], [xx,yy]=list[i], n=Math.ceil((xx-x)*320);
      for(let j=0;j<n;j++){
        let f=j/n;
        line.push({x:x+(xx-x)*f,y:y+(yy-y)*(.5-.5*cos(PI*f))});
      }
    }
    line.push({x:list.at(-1)[0],y:list.at(-1)[1]});
    return line;
  }
  const demo=hills([[0,.355],[.08,.39],[.298,.055],[.516,.91],[.703,.31],[.83,.78],[1,.45]]);
  const demoCode=RideLink.encode(demo);
  let lastRandom=-1;
  function randomTrack(){
    let choice;
    do {choice=Math.floor(Math.random()*5)}while(choice===lastRandom);
    lastRandom=choice;
    if(choice===0){
      const a=hills([[0,.27],[.24,.9],[.38,.9]]);
      for(let i=0;i<=128;i++){
        const theta=2*PI*i/128;
        a.push({x:.38+.127*sin(theta)+.115*i/128,y:.49+.41*cos(theta)});
      }
      return a.concat(hills([[.495,.9],[.58,.88],[.78,.24],[1,.73]]));
    }
    if(choice===1)return hills([[0,.08],[.1,.1],[.32,.92],[.55,.39],[.71,.69],[.83,.44],[1,.88]]);
    const n=choice+2;
    const list=Array.from({length:n+1},(_,i)=>[i/n,i%2?.02+Math.random()*.29:.61+Math.random()*.37]);
    list[0][1]=.33+Math.random()*.3;
    return hills(list);
  }
  function info(t) {
    clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;
    toastTimer=setTimeout(()=>$('toast').hidden=true,1800);
  }
  function icon(id,name,label){
    const btn=$(id);btn.querySelector('use').setAttribute('href','#'+name);
    btn.title=label;btn.setAttribute('aria-label',label);
  }
  function newScene(){
    const world=$('world');
    try {scene=new SeasideRide(world)}
    catch(e) {
      console.warn('Using Canvas 2D renderer',e.message);
      const spare=world.cloneNode();world.replaceWith(spare);
      scene=new CanvasRide(spare);
    }
  }
  function fit(c){
    const dpr=Math.min(2.5,devicePixelRatio||1);
    let w=c.clientWidth,h=c.clientHeight;
    if(!w||!h)return;
    c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
    c.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
  }
  function resize(){
    scene.resize(innerWidth,innerHeight,devicePixelRatio||1);
    fit(canvas);fit(mini);paint();dirty=true;
    if(shareBox.open){fit($('preview'));paint(true)}
  }
  function pad(c){
    if(c===mini)return [12,11,13,11];
    return c.clientWidth<460?[15,23,23,15]:[26,28,34,18];
  }
  function paint(preview=false){
    const small=!preview&&mode!=='edit', c=preview?$('preview'):small?mini:canvas;
    const w=c.clientWidth,h=c.clientHeight;
    if(!w||!h)return;
    const ctx=c.getContext('2d');
    const [l,t,r,b]=preview?[11,10,11,10]:pad(c);
    const X=p=>l+(w-l-r)*p.x, Y=p=>t+(h-t-b)*p.y;
    const active=drawing!==null&&stroke.length>1;
    const path=active?stroke:route;
    ctx.clearRect(0,0,w,h);
    $('blank').hidden=!!path.length;
    if(!path.length)return;
    const start=path[0],end=path.at(-1);
    ctx.save();
    ctx.lineCap=ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(X(start),Y(start));
    for (let i=1;i<path.length;i++)ctx.lineTo(X(path[i]),Y(path[i]));
    if(!small&&!active&&path.every((p,i)=>!i||p.x>=path[i-1].x-.0005)){
      ctx.save();
      const grad=ctx.createLinearGradient(0,t,0,h);
      grad.addColorStop(0,'rgba(45,135,254,.15)');grad.addColorStop(1,'rgba(45,135,254,0)');
      ctx.fillStyle=grad;ctx.lineTo(X(end),h);ctx.lineTo(X(start),h);ctx.closePath();ctx.fill();ctx.restore();
      ctx.beginPath();
      for(const p of path)ctx.lineTo(X(p),Y(p));
    }
    ctx.strokeStyle=small?'white':'#1874f8';
    ctx.lineWidth=small?2.35:preview?3:w<460?4:5.3;ctx.stroke();
    const dot=(p,radius,clr,border,bw)=>{
      ctx.beginPath();ctx.arc(X(p),Y(p),radius,0,PI*2);
      ctx.fillStyle=clr;ctx.fill();ctx.strokeStyle=border;ctx.lineWidth=bw;ctx.stroke();
    };
    if(preview) {
      dot(start,3.6,'#fff','#1874f8',2.4);dot(end,4.7,'#ffbf23','#fff',1.5);
    } else if(small) {
      dot(track.sample(distance),5.5,'#ffca2d','#fff',2.5);
    } else {
      dot(start,w<460?5.6:7.3,'#fff','#1874f8',w<460?3.5:4.5);
      if(!active) {
        const k=w<460?.78:1;
        ctx.translate(X(end),Y(end));ctx.scale(k,k);
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-24);ctx.strokeStyle='#15365a';ctx.lineWidth=2.8;ctx.stroke();
        for(let i=0;i<4;i++)for(let j=0;j<3;j++){
          ctx.fillStyle=(i+j)%2?'#fff':'#15365a';
          ctx.fillRect(i*4.5+1,-24+j*4.4,4.55,4.5);
        }
        ctx.beginPath();ctx.arc(0,0,4.4,0,2*PI);ctx.fillStyle='#15365a';ctx.fill();
      } else dot(end,5,'#1874f8','white',2);
    }
    ctx.restore();
  }
  function controls(){
    $('undo').disabled=!history.length||drawing!==null;
    $('share').disabled=$('go').disabled=$('clear').disabled=!code||drawing!==null;
    $('random').disabled=drawing!==null;
  }
  // Local file paths are private and unusable by another device. If you
  // host your own build, change this fallback for downloaded copies.
  const publicDemo='https://doodle-coaster-skyride.mangyanyinxingjia.chatgpt.site/';
  function address(value,sharing=false){
    const local=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    const url=new URL(sharing&&local?publicDemo:location.href);
    url.search='';url.hash=value?'ride='+value:'';
    return url.href;
  }
  function apply(value,save=true,updateURL=true){
    const line=value?RideLink.decode(value):[];
    if(!line)return false;
    if(save){
      history.push(code);
      if(history.length>32)history.shift();
    }
    code=value;route=[];distance=blend=elapsed=0;
    if(code){
      // Build the host and guest rides from exactly the same points.
      track=CoasterTrack.build(line);
      scene.setTrack(track);
      const n=Math.ceil(track.length/.8);
      route=Array.from({length:n+1},(_,i)=>track.sample(track.length*i/n));
    }
    const invited=!!code&&invitation===code;
    $('editor-title').querySelector('span').textContent=invited?'好友的轨道':'画出你的轨道';
    $('editor-title').querySelector('use').setAttribute('href',invited?'#share-icon':'#pencil');
    $('hint').textContent=invited?Math.round(track.length)+' 米 · 约 '+Math.round(track.duration)+' 秒':'按住拖动，松开生成';
    if(updateURL)updateAddress();
    controls();paint();dirty=true;
    return true;
  }
  function updateAddress(){
    // Replacing the fragment keeps a link usable after refresh without
    // turning each edit into a browser history entry.
    try{window.history.replaceState(null,'',address(code))}catch{}
  }
  function loadLink(){
    if(shareBox.open)shareBox.close();
    if(drawing!==null){
      const id=drawing;drawing=null;stroke=[];
      if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    }
    if(mode!=='edit')edit();
    const fragment=location.hash;
    invitation=fragment.startsWith('#ride=')?fragment.slice(6):'';
    history=[];
    if(invitation&&apply(invitation,false,false))return;
    invitation='';
    apply(demoCode,false,false);
    if(fragment.startsWith('#ride=')){
      info('链接不完整，请朋友重新分享。当前为示例轨道');
      try{window.history.replaceState(null,'',address(''))}catch{}
    }
  }
  function addPoint(e){
    const rect=canvas.getBoundingClientRect();
    const [l,t,r,b]=pad(canvas);
    const x=clamp((e.clientX-rect.left-l)/(rect.width-l-r)),y=clamp((e.clientY-rect.top-t)/(rect.height-t-b));
    let p=stroke.at(-1);
    if(!p||Math.hypot((x-p.x)*rect.width,(y-p.y)*rect.height)>=1.1)stroke.push({x,y});
    if(stroke.length>4096)stroke=stroke.filter((_,i)=>i%2===0);
  }
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='edit'||drawing!==null||e.button!==0)return;
    e.preventDefault();drawing=e.pointerId;stroke=[];
    canvas.setPointerCapture(e.pointerId);addPoint(e);controls();
  });
  canvas.addEventListener('pointermove',e=>{
    if(drawing!==e.pointerId)return;
    const parts=e.getCoalescedEvents?.();
    if(parts?.length)for(const q of parts)addPoint(q);
    addPoint(e);paint();
  });
  function finish(e){
    if(drawing!==e.pointerId)return;
    if(e.type==='pointerup')addPoint(e);
    drawing=null;
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    const first=stroke[0],line=stroke;stroke=[];
    if(e.type==='pointerup'&&line.some(p=>Math.hypot((p.x-first.x)*canvas.clientWidth,(p.y-first.y)*canvas.clientHeight)>8)){
      apply(RideLink.encode(line));
    } else {
      if(e.type==='pointerup')info('按住拖动，画出一条线');
      controls();paint();
    }
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,finish);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  $('random').onclick=()=>apply(RideLink.encode(randomTrack()));
  $('clear').onclick=()=>apply('');
  $('undo').onclick=()=>{if(history.length)apply(history.pop(),false)};

  function status(text){
    $('copy-status').textContent=text;$('copy-status').hidden=!text;
  }
  function openShare(){
    if(!code||drawing!==null||shareBox.open)return;
    shareURL.value=address(code,true);
    updateAddress();
    $('length-label').textContent=Math.round(track.length)+' 米';
    $('time-label').textContent='约 '+Math.round(track.duration)+' 秒';
    $('copy').querySelector('span').textContent='复制链接';status('');
    $('send').hidden=typeof navigator.share!=='function';
    shareBox.showModal();fit($('preview'));paint(true);
  }
  function selectLink(){
    shareURL.focus();shareURL.select();shareURL.setSelectionRange(0,shareURL.value.length);
  }
  $('share').onclick=$('share-result').onclick=openShare;
  $('close-share').onclick=()=>shareBox.close();
  shareBox.addEventListener('click',e=>{
    if(e.target!==shareBox)return;
    const rect=shareBox.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)shareBox.close();
  });
  shareURL.onclick=selectLink;
  $('copy').onclick=async()=>{
    const url=shareURL.value;
    let ok=false;
    try{await navigator.clipboard.writeText(url);ok=true}
    catch{
      if(!shareBox.open||url!==shareURL.value)return;
      selectLink();
      try{ok=document.execCommand('copy')}catch{}
    }
    if(!shareBox.open||url!==shareURL.value)return;
    $('copy').querySelector('span').textContent=ok?'已复制':'复制链接';
    status(ok?'链接已复制，粘贴到聊天里就能分享。':'已选中链接，请长按复制或按 Ctrl+C。');
  };
  $('send').onclick=async()=>{
    try{await navigator.share({title:'一笔飞车',text:'来坐坐我画的过山车！',url:shareURL.value})}
    catch(e){if(e.name!=='AbortError')status('系统分享不可用，请复制链接。')}
  };

  // Wind and wheel chatter are synthesized in the browser after a user gesture.
  function startSound(){
    if(!audioOn||!window.AudioContext)return;
    try {
      if(!sound){
        const ctx=new AudioContext();
        const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),arr=buf.getChannelData(0);
        for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
        const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
        src.buffer=buf;src.loop=true;filter.type='lowpass';filter.Q.value=-4;
        gain.gain.value=0;src.connect(filter).connect(gain).connect(ctx.destination);src.start();
        sound={ctx,filter,gain};
      }
      if(sound.ctx.state==='suspended')sound.ctx.resume().catch(()=>{});
    }catch{audioOn=false;icon('sound','mute','开启声音')}
  }
  function tone(freq,volume,length,delay=0,decay=.9){
    if(!sound||!audioOn)return;
    const c=sound.ctx,o=c.createOscillator(),g=c.createGain(),now=c.currentTime+delay;
    o.type='sine';o.frequency.setValueAtTime(freq,now);
    o.frequency.exponentialRampToValueAtTime(freq*decay,now+length);
    g.gain.setValueAtTime(.0001,now);
    g.gain.linearRampToValueAtTime(volume,now+.006);
    g.gain.exponentialRampToValueAtTime(.0001,now+length);
    o.connect(g).connect(c.destination);o.start(now);o.stop(now+length+.02);
  }
  function wind(speed=0){
    if(!sound)return;
    const now=sound.ctx.currentTime,k=audioOn?clamp(speed/30):0;
    sound.filter.frequency.setTargetAtTime(290+1650*k,now,.14);
    sound.gain.gain.setTargetAtTime(k*.39,now,.09);
    if(k>0&&distance-lastTie>2.18){
      lastTie=distance;tone(139+47*k,.028+k*.033,.078,0,.38);
    }
  }
  $('sound').onclick=()=>{
    audioOn=!audioOn;
    if(audioOn){startSound();tone(590,.045,.16)}
    else wind(0);
    icon('sound',audioOn?'volume':'mute',audioOn?'关闭声音':'开启声音');
  };
  if(!document.fullscreenEnabled)$('screen').hidden=true;
  $('screen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{info('当前浏览器不支持全屏')}
  };
  document.addEventListener('fullscreenchange',()=>{
    icon('screen',document.fullscreenElement?'shrink':'expand',document.fullscreenElement?'退出全屏':'全屏');
    resize();
  });
  function state(next){
    mode=next;document.body.dataset.mode=mode;
    const edit=mode==='edit',riding=mode==='run',done=mode==='end';
    $('editor').hidden=!edit;$('ride').hidden=edit;
    $('message').hidden=riding||edit;
    $('ride').inert=!riding;
    $('toast').hidden=true;
    if(!riding)wind(0);
    if(!edit&&!riding){
      $('message-title').textContent=done?'到达终点！':'已暂停';
      $('again').querySelector('span').textContent=done?'再坐一次':'继续乘坐';
      $('again').querySelector('use').setAttribute('href',done?'#loop':'#play');
      $('distance').textContent=Math.round(done?track.length:distance)+' m';
      $('fastest').textContent=Math.round((done?track.maxSpeed:track.sample(distance).speed)*3.6)+' km/h';
      $('duration').textContent=elapsed.toFixed(1)+' s';
      const labels=document.querySelectorAll('.stats small');
      labels[0].textContent=done?'轨道长度':'已行驶';
      labels[1].textContent=done?'最高时速':'当前时速';
      $('again').focus({preventScroll:true});
    }
    fit(mini);fit(canvas);paint();lastTime=performance.now();dirty=true;
  }
  function start(){
    if(!code||drawing!==null||shareBox.open)return;
    lastTie=elapsed=distance=0;blend=reduce.matches?1:0;
    startSound();tone(554,.065,.21);tone(830,.056,.35,.13);state('run');
  }
  function pause(){
    if(mode==='run') state('pause');
    else if(mode==='pause'){startSound();state('run')}
  }
  function edit(){
    distance=blend=elapsed=0;state('edit');
  }
  $('go').onclick=$('restart').onclick=start;
  $('pause').onclick=pause;
  $('edit').onclick=$('redraw').onclick=edit;
  $('again').onclick=()=>mode==='pause'?pause():start();
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='run')pause()});
  document.addEventListener('keydown',e=>{
    if(e.repeat||drawing!==null||shareBox.open)return;
    if(e.code==='Escape'&&mode!=='edit'){edit();return}
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'&&mode==='edit'){e.preventDefault();$('undo').click();return}
    if(e.code!=='Space'&&e.code!=='Enter')return;
    if(e.target.closest('button')&&e.code==='Enter')return;
    e.preventDefault();
    if(mode==='edit'||mode==='end')start();else pause();
  });
  function move(dt){
    if(blend<1){blend=Math.min(1,blend+dt*2.5);dt*=smooth(blend)}
    // Use distance-domain velocities even when the frame rate fluctuates.
    while(dt>1e-6&&distance<track.length){
      const d=Math.min(.012,dt),s=track.sample(distance);
      const v=track.sample(distance+d*s.speed*.5).speed;
      const used=Math.min(d,(track.length-distance)/v);
      elapsed+=used;distance=Math.min(track.length,distance+used*v);dt-=d;
    }
    const here=track.sample(distance);
    $('speed').textContent=Math.round(here.speed*3.6*smooth(blend));
    $('height').textContent=Math.round(here.p[1]);
    paint();wind(here.speed*smooth(blend));
    if(distance>=track.length-.0001){
      state('end');tone(523,.05,.3);tone(659,.05,.32,.12);tone(784,.05,.52,.24);
    }
  }
  function animate(now){
    const dt=clamp((now-lastTime)/1000,0,.12);
    lastTime=now;
    if(mode==='run'){move(dt);dirty=true}
    if(mode==='run'||!reduce.matches&&mode==='edit')clock+=dt;
    if(dirty||(mode==='edit'&&!reduce.matches&&drawing===null&&now-lastPaint>67)){
      scene.render(distance,clock,mode!=='edit',smooth(blend));dirty=false;lastPaint=now;
    }
    requestAnimationFrame(animate);
  }
  newScene();loadLink();resize();
  window.addEventListener('hashchange',loadLink);
  window.addEventListener('resize',resize);
  requestAnimationFrame(animate);
})();
