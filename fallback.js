// A perspective renderer for browsers where WebGL is unavailable. The ride
// frame comes from the same arc-length samples as the WebGL camera.
(() => {
  'use strict';
  const TAU = Math.PI * 2, near = .15;
  const add = (a,b,k=1) => [a[0]+k*b[0], a[1]+k*b[1], a[2]+k*b[2]];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const at = (t,x,y,z=0) => add(add(add(t.p,t.r,x),t.u,y),t.f,z);
  const mul = (p,k) => p.map(v=>v*k);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const mix = (a,b,t) => add(mul(a,1-t),b,t);
  const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
  const ring = (p,r,count,phase=0) => Array.from({length: count},(_,i) => {
    const a = phase + TAU*i/count;
    return add(p,[Math.cos(a),0,Math.sin(a)],r);
  });
  function landscape() {
    let seed=54678;
    const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
    const items=[];
    function group(p,radius,layer=0) {
      const faces=[];
      items.push({p,radius,layer,faces});
      return (color,...v) => faces.push({color,v});
    }
    // A continuous mountain silhouette, with a second layer of shaded ridges.
    for (let k=0;k<2;k++) {
      const base=ring([0,-3,0],k?335:495,52,k*.1);
      const crest=base.map(p=>[p[0],(random()**2*76+27)*(k?.7:1),p[2]]);
      base.forEach((a,i)=>{
        const b=base[(i+1)%base.length], c=crest[(i+1)%base.length], d=crest[i];
        const face=group(mul(add(a,c),.5),95,3-k);
        face(k?'#72c5d7':'#a4dcea',a,b,c,d);
        face(k?'#66b7ca':'#93cfdf',a,c,d);
      });
    }
    function island(x,z,r,h) {
      const face=group([x,0,z],r*1.25+h,1);
      const shore=ring([x,0,z],r,11).map(([a,,b],i)=>[x+(a-x)*(.92+.13*Math.cos(i*3+x)),0,z+(b-z)*(.76+.19*Math.sin(i*2+z))]);
      const contour=(s,y)=>shore.map(([a,,b])=>[x+(a-x)*s,y,z+(b-z)*s]);
      face('#72e4de',...contour(1.18,.01));
      face('#c4f9eb',...contour(1.06,.04));
      face('#ffdf9f',...shore);
      const sand=contour(.88,.3), rim=contour(.71,h*.6);
      const top=[x+.1*r,h,z+.09*r];
      face('#7fc949',...sand);
      for(let i=0;i<shore.length;i++) {
        let j=(i+1)%shore.length;
        face(['#33ac85','#4fc285','#26a68a'][i%3],sand[i],sand[j],rim[j],rim[i]);
        face(['#7bcd61','#6fc962','#a1dc63'][i%3],rim[i],rim[j],top);
      }
      for (let i=0;i<10;i++) {
        const a=TAU*random(), d=.65*r*Math.sqrt(random());
        const base=[x+d*Math.cos(a), h*(1-d*.65/r)-.1, z+d*Math.sin(a)];
        const ht=r*(.13+.13*random());
        const foot=ring(base,.24*ht,5);
        for(let j=0;j<5;j++)
          face(['#1d9377','#187a74','#149477','#51b966','#27a76d'][j],foot[j],foot[(j+1)%5],add(base,[0,ht,0]));
      }
      if(x===4 || x===-146) {
        const q=(a,b)=>[x+.1*r,h+b,z+.09*r+a];
        for(let k=0;k<5;k++) {
          const b=3*k, w=2.3-.19*k;
          face(k%2?'#ff4a35':'#fff8e9',q(-w,b),q(w,b),q(w-.19,b+3),q(.19-w,b+3));
          face('#17456a24',q(.1,b),q(w,b),q(w-.19,b+3),q(.1,b+3));
        }
        face('#1b516d',q(-2,14.7),q(2,14.7),q(2,15.3),q(-2,15.3));
        face('#ffe188',q(-1.15,15.3),q(1.15,15.3),q(1.15,17.4),q(-1.15,17.4));
        face('#ff4830',q(-2,17.4),q(2,17.4),q(0,19.5));
      }
    }
    [[-45,-93,31,13],[4,68,27,11],[94,-48,23,9],[158,84,41,15],
      [161,-6,24,12],[-146,5,37,13],[67,108,41,15],[-104,87,30,12],
      [35,-145,51,21],[-165,-116,34,14],[6,171,28,16],[201,-104,51,23]]
      .forEach(args=>island(...args));
    for(let i=0;i<320;i++) {
      const p=[random()*390-195,.02,random()*320-160];
      const face=group(p,3,1.5);
      const l=random()*1.7+.3;
      face(i%4?'#7ce4e3':'#c7f6f0',add(p,[0,0,-l]),add(p,[.22,0,0]),add(p,[0,0,l]),add(p,[-.15,0,0]));
    }
    for (const [x,z] of [[-35,11],[15,-60],[110,4],[123,100],[-128,-62],[-78,44]]) {
      const p=[x,.1,z], face=group(p,7);
      const q=(a,b)=>add(p,[a*.3,b,a]);
      face('#214a69',q(-2.2,.65),q(2.4,.65),q(1.72,0),q(-1.6,0));
      face('#fffaf2',q(-1.95,.84),q(-.12,.84),q(-.12,6.9));
      face('#ff8648',q(.06,6.1),q(.06,.84),q(1.8,.84));
      face('#fff',q(-.2,0),q(-.2,.18),q(-5,.05));
    }
    for(let i=0;i<26;i++) {
      const a=i*TAU/26;
      items.push({p:[Math.cos(a)*275,55+85*random(),Math.sin(a)*275],radius:20+24*random(),layer:4,cloud:true});
    }
    [[-32,59,-89,10],[13,68,28,12],[90,110,-74,12],[192,57,88,9],
      [-145,62,85,10],[35,71,-158,13],[-110,103,-118,13]].forEach(([x,y,z,r],i)=>
      items.push({p:[x,y,z],radius:r,layer:0,balloon:i+1}));
    return items;
  }

  function railGeometry(track) {
    const pieces=[], steps=Math.ceil(track.length/.56);
    const end=track.sample(track.length);
    const path=Array.from({length:steps+1},(_,i)=>track.sample(track.length*i/steps));
    const section=i=>i<=steps ? path[i] : {...end,p:add(end.p,end.f,(i-steps)*.56)};
    const frame=t=>[-1,1].map(sign=>[
      at(t,sign*1.13,-.11),at(t,sign*1.125,.04),at(t,sign*1.03,.115),
      at(t,sign*.965,.12),at(t,sign*.89,.07),at(t,sign*.89,-.085)
    ]);
    let a=section(0), ends=frame(a);
    for(let i=1;i<=steps+10;i++) {
      const b=section(i), next=frame(b);
      const p=mul(add(a.p,b.p),.5);
      const faces=[];
      const face=(color,...v)=>faces.push({color,v});
      if(i%14===1 && a.u[1]>.4 && Math.abs(a.f[1])<.85) {
        const head=at(a,0,-.38);
        if(!path.some(({p})=>p[1]<head[1]-.8 && Math.hypot(p[0]-head[0],p[2]-head[2])<2))
          pieces.push({p:head,radius:head[1]+3,layer:0,post:true});
      }
      face('#bb391b',at(a,-.19,-.34),at(b,-.19,-.34),at(b,.19,-.34),at(a,.19,-.34));
      if(i%2===0) {
        face('#f67515',at(a,-1.12,-.27),at(a,1.12,-.27),at(a,1.12,-.1),at(a,-1.12,-.1));
        face('#ffbf33',at(a,-1.12,-.1),at(a,1.12,-.1),at(a,1.12,-.1,.24),at(a,-1.12,-.1,.24));
      }
      const shade=['#c63320','#ff7928','#ffd065','#ff8e22','#ed441b','#b43125'];
      for(let j=0;j<2;j++) {
        const A=ends[j],B=next[j];
        for(let k of [5,0,4,1,3,2]) {
          const l=(k+1)%6;
          face(shade[k],A[k],B[k],B[l],A[l]);
        }
      }
      pieces.push({p,radius:1.4,layer:0,faces,rail:ends,next,up:a.u});
      a=b; ends=next;
    }
    const gate=[];
    function rect(x,y,w,h,color) {
      gate.push({color,v:[at(end,x,y),at(end,x+w,y),at(end,x+w,y+h),at(end,x,y+h)]});
    }
    for(const x of [-2.2,2])rect(x,-.12,.2,4.2,'#fff');
    rect(-2.24,3.7,4.48,.96,'#fffcf6');
    for(let i=0;i<14;i++)for(let j=0;j<3;j++)if((i+j)%2===0)rect(-2.24+.32*i,3.7+j*.32,.32,.32,'#1d3750');
    pieces.push({p:at(end,0,2),radius:4,faces:gate,layer:0});
    return pieces;
  }

  // Clip in camera space before dividing by depth. Without this, a sleeper
  // moving behind the rider would briefly stretch across the viewport.
  function clip(points) {
    const out=[];
    let a=points[points.length-1];
    for(const b of points) {
      if((a[2]<near)!==(b[2]<near)) out.push(add(a,add(b,a,-1),(near-a[2])/(b[2]-a[2])));
      if(b[2]>=near) out.push(b);
      a=b;
    }
    return out;
  }
  function sprite(ctx,item) {
    if(item.cloud) {
      ctx.fillStyle='#fffefa';
      ctx.beginPath();
      for(const [x,y,r] of [[-.62,.06,.23],[-.31,-.04,.32],[.03,-.18,.43],[.4,0,.3],[.68,.12,.17]]) {
        ctx.moveTo(x+r,y); ctx.arc(x,y,r,0,TAU);
      }
      ctx.fill();
      ctx.fillStyle='#dcf6ff'; ctx.beginPath();
      ctx.ellipse(0,.2,.79,.13,0,0,TAU); ctx.fill();
    } else {
      const main=['#f6523c','#ff9d0b','#ff6d64'][item.balloon%3];
      ctx.fillStyle='#704b39'; ctx.fillRect(-.14,.71,.28,.22);
      ctx.fillStyle='#c08348'; ctx.fillRect(-.16,.71,.32,.07);
      ctx.strokeStyle='#62444a'; ctx.lineWidth=.018;
      ctx.beginPath();ctx.moveTo(-.12,.75);ctx.lineTo(-.17,.42);ctx.moveTo(.12,.75);ctx.lineTo(.17,.42);ctx.stroke();
      for(const [w,color] of [[.79,main],[.55,'#fff6d3'],[.22,main]]) {
        ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,-1);
        ctx.bezierCurveTo(w,-1,w*1.3,-.28,w*.3,.46);
        ctx.lineTo(-w*.3,.46);ctx.bezierCurveTo(-w*1.3,-.28,-w,-1,0,-1);ctx.fill();
      }
      ctx.fillStyle='#b7462c';ctx.fillRect(-.19,.44,.38,.075);
    }
  }

  class CanvasRide {
    constructor(canvas) {
      this.ctx=canvas.getContext('2d',{alpha:false});
      this.scene=landscape();
      this.resize(canvas.clientWidth||window.innerWidth||1,canvas.clientHeight||window.innerHeight||1,window.devicePixelRatio||1);
    }
    resize(w,h,dpr=1) {
      this.w=Math.max(1,w);this.h=Math.max(1,h);
      const ratio=clamp(dpr,.5,1.5);
      const canvas=this.ctx.canvas;
      canvas.width=Math.round(this.w*ratio);canvas.height=Math.round(this.h*ratio);
      canvas.style.width=this.w+'px';canvas.style.height=this.h+'px';
      this.ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    setTrack(track) {
      this.track=track;
      if(!track){this.objects=this.scene;return}
      const path=Array.from({length:Math.ceil(track.length/2)+1},(_,i)=>track.sample(i*2).p);
      this.objects=this.scene.filter(o=>{
        if(o.layer!==1&&!o.balloon)return true;
        const [a,b,c]=o.p;
        return !path.some(([x,y,z])=>(a-x)**2+(c-z)**2+(b-y)**2<(o.radius+2)**2);
      }).concat(railGeometry(track));
    }
    render(s,time=0,riding=false,blend=riding?1:0) {
      if(!this.track) return;
      const {ctx,w,h}=this, cx=w*.5, cy=h*.5;
      const t=this.track.sample(s);
      const up=[0,1,0];
      const start=Math.hypot(t.f[0],t.f[2])>.3?[t.f[0],0,t.f[2]]:cross(up,t.r);
      const look=mix(mix(t.f,this.track.sample(s+1.8).f,.22),this.track.sample(s+4.3).f,.095);
      const slope=Math.sign(t.f[1])*Math.max(0,Math.abs(t.f[1])-.18);
      const F=unit(mix(unit(add(mul(unit(start),Math.sqrt(1-slope*slope)),up,slope-.134)),add(look,t.u,-.118),blend));
      const R=unit(cross(F,mix(up,t.u,blend))), U=cross(R,F);
      const eye=mix(add(t.p,up,1.46),at(t,0,1.39),blend);
      const fov=Math.min(90,60+Math.max(0,1.52-w/h)*27)+blend*(6+Math.min(10,t.speed*.31));
      const f=cy/Math.tan(fov*Math.PI/360);
      const camera=p=>{
        const d=add(p,eye,-1);
        return [dot(d,R),dot(d,U),dot(d,F)];
      };
      // Sky and water share a horizon that follows roll and inversions.
      const length=Math.hypot(R[1],U[1]);
      if(length<.0001) ctx.fillStyle=F[1]>=0?'#318eed':'#119cc4';
      else {
        const dx=R[1]*f/length**2,dy=-U[1]*f/length**2;
        const x=cx-dx*F[1],y=cy-dy*F[1];
        const gradient=ctx.createLinearGradient(x-dx,y-dy,x+dx,y+dy);
        for(const [i,c] of [[0,'#0996c3'],[.36,'#24ced1'],[.499,'#89ece7'],[.5,'#eefcff'],[.65,'#83e0ff'],[.85,'#3aaffb'],[1,'#318eed']]) gradient.addColorStop(i,c);
        ctx.fillStyle=gradient;
      }
      ctx.fillRect(0,0,w,h);
      function paint(color,points,seal=false) {
        let v=points.map(camera);
        if(v.some(p=>p[2]<near)) v=clip(v);
        if(v.length<3) return;
        ctx.fillStyle=color; ctx.beginPath();
        for(const [x,y,z] of v) ctx.lineTo(cx+f*x/z,cy-f*y/z);
        ctx.closePath();ctx.fill();
        if(seal) {ctx.strokeStyle=color;ctx.lineWidth=.7;ctx.stroke()}
      }
      const visible=[], rx=cx/f, ry=cy/f;
      for(const obj of this.objects) {
        const c=camera(obj.p), r=obj.radius;
        if(c[2]+r<near || Math.abs(c[0])>c[2]*rx+r*(rx+1) || Math.abs(c[1])>c[2]*ry+r*(ry+1)) continue;
        visible.push({obj,c,depth:c[2]+obj.layer*900+(obj.post?.35:0)});
      }
      visible.sort((a,b)=>b.depth-a.depth);
      for(const {obj,c} of visible) {
        if(obj.cloud || obj.balloon) {
          if(c[2]<1) continue;
          const k=obj.radius*f/c[2];
          ctx.save();ctx.translate(cx+f*c[0]/c[2],cy-f*(c[1]+(obj.balloon?Math.sin(time*.6+obj.balloon):0))/c[2]);
          ctx.rotate(Math.atan2(R[1],U[1]));ctx.scale(k,k);
          sprite(ctx,obj);ctx.restore();
        } else if(obj.post) {
          const a=obj.p, b=[a[0],0,a[2]];
          const dir=[R[0],0,R[2]];
          paint('#abc6d2',[add(a,dir,-.29),add(b,dir,-.44),add(b,dir,.44),add(a,dir,.29)]);
          paint('#f6ffff',[add(a,dir,-.29),add(b,dir,-.44),add(b,dir,.12),add(a,dir,.08)]);
        } else if(obj.rail && c[2]>29) {
          for(let i=0;i<2;i++) {
            const a=obj.rail[i],b=obj.next[i];
            paint('#ff661e',[a[1],a[4],b[4],b[1]],true);
          }
          if(obj.faces.length>13) paint('#ffbc33',obj.faces[2].v,true);
        } else {
          for(const face of obj.faces) paint(face.color,face.v,!!obj.rail);
        }
      }
    }
  }
  window.CanvasRide=CanvasRide;
})();
