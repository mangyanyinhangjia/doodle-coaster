(() => {
  'use strict';
  const T = THREE, V = (x,y,z) => new T.Vector3(x,y,z);
  const pi = Math.PI, tau = 2*pi, {sin,cos,max,min,pow,abs} = Math;
  const unit = a => V(cos(a),0,sin(a)), up = V(0,1,0);
  let seed = 1735;
  function rand(){ seed = (seed*16807)%2147483647; return seed / 2147483647 }
  const range = (a,b) => a+(b-a)*rand();
  const pick = a => a[Math.floor(rand()*a.length)];
  const cache = new Map();
  function col(c){
    if (c.isColor) return c;
    if (!cache.has(c)) cache.set(c,new T.Color(c));
    return cache.get(c);
  }
  const sun = V(-.37,.82,-.46).normalize();
  const tmpA = V(),tmpB=V();
  // Bake sunlight into the static geometry. One draw call for the whole archipelago.
  class Batch {
    constructor(){ this.xyz=[]; this.rgb=[] }
    tri(a,b,c,color,shade){
      if (shade==null) {
        const n = tmpA.subVectors(b,a).cross(tmpB.subVectors(c,a)).normalize();
        shade = .52 + n.y*.12 + .47*max(0,n.dot(sun)) + .08*max(0,-n.dot(sun));
      }
      let base = col(color);
      const r=base.r*shade,g=base.g*(.14+.86*shade),bl=base.b*(.32+.68*shade);
      this.xyz.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
      this.rgb.push(r,g,bl,r,g,bl,r,g,bl);
    }
    quad(a,b,c,d,color,shade) { this.tri(a,b,c,color,shade);this.tri(a,c,d,color,shade) }
    prop(group,at,scale=1,angle=0){
      group.position.copy(at); group.scale.multiplyScalar(scale);group.rotation.y+=angle;
      group.updateMatrixWorld(true);
      group.traverse(obj=>{
        if (!obj.isMesh) return;
        let g=obj.geometry,idx=g.index, attr=g.attributes.position;
        let vert = i=>V().fromBufferAttribute(attr,idx?idx.getX(i):i).applyMatrix4(obj.matrixWorld);
        for(let i=0,l=idx?idx.count:attr.count;i<l;i+=3){
          let material=Array.isArray(obj.material)?obj.material[g.groups.find(e=>i>=e.start&&i<e.start+e.count)?.materialIndex||0]:obj.material;
          this.tri(vert(i),vert(i+1),vert(i+2),material.color);
        }
      });
    }
    cone(p,rb,rt,h,n,color,cap=true,phase=0){
      const q=p.clone().addScaledVector(up,h);
      let a,b;
      for(let i=0;i<=n;i++){
        const d=unit(phase+tau*i/n),c=p.clone().addScaledVector(d,rb),e=q.clone().addScaledVector(d,rt);
        if (i) {
          this.tri(a,b,c,color);
          if(rt>0) {this.tri(c,b,e,color); if(cap)this.tri(q,e,b,color)}
        }
        a=c;b=e;
      }
    }
    ellipse(p,x,z,color,n=12){
      let last;
      for(let i=0;i<=n;i++){
        const a=tau*i/n,cur=V(p.x+cos(a)*x,p.y,p.z+sin(a)*z);
        if(i) this.tri(p,cur,last,color,1);
        last=cur;
      }
    }
    mesh(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
      g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
      const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      this.xyz.length=0;this.rgb.length=0;
      return m;
    }
  }
  function pine(b,p,h) {
    const bark=0x916457;
    b.cone(p,h*.055,h*.044,h*.45,5,bark,false);
    const leaves=pick([[0x147e75,0x18ac83],[0x12877a,0x42b972],[0x35a16c,0x86cb56],[0x1b9782,0x6fc251]]);
    b.cone(p.clone().addScaledVector(up,h*.18),h*.29,0,h*.62,7,leaves[0]);
    b.cone(p.clone().addScaledVector(up,h*.42),h*.224,0,h*.58,7,leaves[1]);
    b.ellipse(p.clone().addScaledVector(up,.03).add(V(h*.085,0,h*.08)),h*.26,h*.19,0x72b94c,7);
  }
  function island(b,x,z,r,h,count,landmark,scale=1) {
    const n=22,offsets=Array.from({length:n},()=>range(.9,1.13)), center=V(x,h,z);
    let last;
    const layer=(f,y,clr,distort=0)=>{
      let ring=offsets.map((k,i)=>unit(tau*i/n).multiplyScalar(r*k*f).add(V(x,y+range(-distort,distort),z)));
      if(last)for(let i=0;i<n;i++){
        let j=(i+1)%n;
        b.quad(last[i],ring[i],ring[j],last[j],clr);
      }
      last=ring;
    };
    layer(1.23,.024);
    layer(1.12,.075,0x68ede1);
    layer(1.08,.10,0xd1fff0);
    layer(.94,.87,0xffe2a3,.35);
    layer(.86,h*.59,0xc09278,h*.17);
    layer(.79,h*.89,0xe3b58a,h*.06);
    layer(.785,h*.95,0x609e49);
    layer(.72,h,0xa6d952);
    for(let i=0;i<n;i++)b.tri(center,last[(i+1)%n],last[i],0xa9dd56);
    for(let i=0;i<count;i++){
      let a=rand()*tau,d=range(landmark?.28:.03,.63)*r;
      if(landmark&&cos(a)<-.45&&abs(sin(a))<.65)continue;
      pine(b,center.clone().addScaledVector(unit(a),d),range(.55,1.25)*min(9,r*.42));
    }
    if(landmark) b.prop(landmark,center,scale,range(-.25,.25));
    for(let i=0;i<8;i++){
      let pt=unit(rand()*tau).multiplyScalar(r*range(.91,1.21)).add(V(x,-.1,z));
      let size=range(.4,1.7); b.cone(pt,size,size*.55,size*.87,6,0xb6a38d,true,rand()*pi);
    }
  }
  function ridge(b,radius,height,base,light,dark) {
    const n=70;
    const ring=Array.from({length:n},(_,i)=>{
      const dir=unit(tau*i/n);
      const h = (height*(.65+.21*sin(i*1.3)+.14*sin(i*3.11)+.24*rand()));
      return [dir.clone().multiplyScalar(radius*.66).add(V(0,-2,0)),
        dir.clone().multiplyScalar(radius*.82+range(-13,15)).add(V(0,.48*h,0)),
        dir.clone().multiplyScalar(radius).add(V(range(-15,15),h,range(-15,15)))];
    });
    ring.forEach(([a,b1,c],i)=>{
      const [d,e,f]=ring[(i+1)%n];
      b.tri(a,b1,d,base,1);b.tri(d,b1,e,pick([light,base]),1);
      b.tri(b1,c,e,pick([dark,base]),1);b.tri(c,f,e,light,1);
    })
  }
  function buildScenery(scene) {
    seed=1735;
    const b=new Batch();
    ridge(b,405,100,0x68acc0,0x8fcad0,0x638fbe);
    ridge(b,290,63,0x358fa9,0x56b8ae,0x3287a6);
    const avoid=[];
    function land(x,z,r,h,count,prop,scale){
      const group=new Batch();
      island(group,x,z,r,h,count,prop,scale);
      const m=group.mesh();scene.add(m);
      avoid.push({m,x,z,r:r*1.03+2,high:h+(prop?26:13),low:-10});
    }
    for(let i=0;i<23;i++){
      let a=tau*i/23,r=range(142,205);
      land(r*cos(a)*1.27,r*sin(a),range(13,26),range(4,19),12);
    }
    const P=ParkProps;
    land(-33,-92,28,18,28,P.lighthouse(),1.19);
    land(-34,23,23,15,25,P.windmill(),1.24);
    land(66,93,22,9,24);
    land(45,-69,26,11,26,P.windmill(),1.1);
    land(152,-22,26,9,21,P.lighthouse(),1.13);
    land(-163,-13,29,10,20,P.windmill(),1.21);
    for(let [x,z,r] of [[-83,-74,11],[-81,48,11],[-5,-47,11],[29,50,13],[110,-56,16],[94,120,11],[3,115,21],[14,-136,29],[132,35,12]]){
      land(x,z,r,r*.4,10);
    }
    [[-54,-27,1.12],[-70,20,1.18],[-4,13,1.1],[61,-31,1.23],[90,49,.88],[5,-74,.85],[148,16,1]].forEach(([x,z,k],i)=>{
      const boat=new Batch();
      boat.ellipse(V(x,.057,z),1.2*k,3*k,0x149fae);
      boat.prop(P.sailboat(i%3),V(x,.03,z),k,range(-.52,.52));
      const m=boat.mesh();scene.add(m);avoid.push({m,x,z,r:6,low:-10,high:10});
    });
    for(let i=0;i<1500;i++){
      const x=range(-200,200),z=range(-165,165),w=range(.35,3.2);
      b.ellipse(V(x,.05,z),w*.063,w,pick([0x65e7ec,0x40d5de,0x8feff0,0xa8faf5]),4);
    }
    const sea=b.mesh();scene.add(sea);
    const flyerLocations=[[-43,-59,52,.81],[21,-31,66,.66],[120,136,53,.85],[-108,-79,28,.67],[-139,30,58,.79],[59,98,71,.91],[2,140,52,.65]];
    const balloons=flyerLocations.map(([x,z,y,k],i)=>{
      const b=new Batch(); b.prop(P.balloon(i%3),V(0,0,0),k,i);
      let m=b.mesh();m.position.set(x,y,z);scene.add(m);
      avoid.push({m,x,z,r:k*7+4,low:y-5,high:y+k*20+4});return m;
    });
    // Faceted cloud banks in the distance.
    const clouds=new Batch(), puff=new T.SphereGeometry(1,10,7);
    const cloudMat = new T.MeshBasicMaterial({color:0xffffff});
    for(let i=0;i<29;i++){
      const a=tau*i/29, loc=unit(a).multiplyScalar(range(211,335));
      loc.y=range(66,137);
      if(loc.x>0&&loc.z<-.34*loc.x)loc.y-=31;
      const k=range(4,11);
      for(let j=-3;j<=3;j++){
        let e=(4-abs(j))/4;
        const m=new T.Mesh(puff,cloudMat);
        m.scale.set(k*range(1,2),k*range(1.2,2.22)*e,k*1.7);
        clouds.prop(m,loc.clone().addScaledVector(unit(a+pi/2),j*k*1.3).addScaledVector(up,k*e*.76));
      }
    }
    const cloud=clouds.mesh();
    const color=cloud.geometry.attributes.color;
    for(let i=0;i<color.count;i++){let k=color.getX(i);color.setXYZ(i,.62+.36*k,.81+.19*k,1)}
    cloud.material.fog=false;scene.add(cloud);puff.dispose();cloudMat.dispose();
    const animate=t=>{
      balloons.forEach((obj,i)=>{obj.position.y=flyerLocations[i][2]+sin(.6*t+i)*.77;obj.rotation.y=sin(.25*t+i)*.09});
      cloud.rotation.y=sin(t*.009)*.13;
    };
    animate.clearPath=tr=>{
      const path=Array.from({length:1+Math.ceil(tr.length)},(_,i)=>tr.sample(i).p);
      for(const {x,z,r,m,low,high} of avoid)
        m.visible=!path.some(([a,y,b])=>y<high&&y>low&&(x-a)**2+(z-b)**2<r*r);
    };
    return animate;
  }
  function skyAndSea(scene){
    const sky=new T.Mesh(new T.SphereGeometry(530,32,24),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:'varying vec3 dir; void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:`varying vec3 dir;
      void main(){
        vec3 d = normalize(dir);
        float a = pow(clamp(d.y*1.54,0.,1.),.58);
        vec3 c = mix(vec3(.735,.949,1.),vec3(.065,.59,.979),a);
        float s = max(0.,dot(d,normalize(vec3(.97,.49,-.42))));
        c+=vec3(.18,.13,.04)*pow(s,16.)+vec3(.33,.19,.09)*pow(s,105.);
        gl_FragColor=vec4(c,1.);
      }`
    }));
    scene.add(sky);
    const water=new T.Mesh(new T.PlaneGeometry(1100,1100),new T.ShaderMaterial({
      uniforms:{time:{value:0}},
      vertexShader:'varying vec3 world; void main(){ world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',
      fragmentShader:`varying vec3 world;uniform float time;
      void main(){
        float dist=length(world-cameraPosition);
        vec2 p=world.xz;
        float k=.47+.19*sin(.095*p.y+.045*p.x)+.11*sin(.05*p.x);
        vec3 c=mix(vec3(.035,.628,.813),vec3(.08,.885,.83),k);
        float wave=sin(p.x*2.+sin(p.y*1.14)+time*1.6)+sin(p.y*2.4+p.x*6.+time*2.4);
        c+=max(0.,wave-1.83)*1.35*(1.-smoothstep(40.,108.,dist));
        c=mix(c,vec3(.67,.91,1.),smoothstep(76.,356.,dist));
        gl_FragColor=vec4(c,1.);
      }`
    }));water.rotation.x=-pi/2;scene.add(water);
    return (cam,t)=>{sky.position.copy(cam.position);water.material.uniforms.time.value=t};
  }
  const vector = a=>V().fromArray(a);
  const frame=s=>({p:vector(s.p),r:vector(s.r),u:vector(s.u),f:vector(s.f)});
  const pos=(s,x,y,z=0)=>s.p.clone().addScaledVector(s.r,x).addScaledVector(s.u,y).addScaledVector(s.f,z);
  function block(b,s,x,y,z,w,h,d,color){
    const v=(i,j,k)=>pos(s,x+w*i/2,y+h*j/2,z+d*k/2);
    let a=v(-1,1,-1),c=v(1,1,-1),e=v(1,1,1),g=v(-1,1,1);
    let l=v(-1,-1,-1),m=v(1,-1,-1),n=v(1,-1,1),o=v(-1,-1,1);
    b.quad(a,c,e,g,color);b.quad(l,o,n,m,color);
    b.quad(a,l,m,c,color);b.quad(g,e,n,o,color);
    b.quad(a,g,o,l,color);b.quad(c,m,n,e,color);
  }
  function rails(track) {
    const b=new Batch(),len=track.length;
    const gauge=1.09, steps=Math.ceil(len/.53);
    let frames=Array.from({length:steps+1},(_,i)=>frame(track.sample(i*len/steps)));
    function tube(x,y,r,n,color,highlight){
      let prev;
      for (const s of frames) {
        const pts=Array.from({length:n},(_,j)=>pos(s,x+r*cos(j*tau/n),y+r*sin(j*tau/n)));
        if (prev)for(let j=0;j<n;j++){
          const k=(j+1)%n, sn=sin((j+.5)*tau/n);
          const lum=.77+.24*sn+.09*cos((j+.5)*tau/n);
          b.quad(prev[j],prev[k],pts[k],pts[j],highlight&&j===Math.floor(n*.26)?highlight:color,lum);
        }
        prev=pts;
      }
    }
    tube(0,-.56,.224,8,0xc63518);
    for(let x of [-gauge,gauge]) tube(x,0,.131,12,0xff501b,0xffab52);
    for(let d=0;d<=len;d+=1.09){
      const s=frame(track.sample(d));
      block(b,s,0,-.213,0,gauge*2+.15,.15,.245,0xffb127);
      block(b,s,0,-.35,0,.44,.17,.227,0xf6581b);
      for (let x of [-gauge,gauge])block(b,s,x,-.118,0,.245,.13,.28,0xe64012);
    }
    const support=(s)=>{
      if(s.u.y<.44||abs(s.f.y)>.86)return;
      const top=pos(s,0,-.57),ground=V(top.x,0,top.z);
      // Leave the car's clearance envelope clear, even on self-crossing drawings.
      for(let i=0;i<frames.length;i+=2) {
        let p=frames[i].p;
        if(p.y<top.y-.6 && Math.hypot(top.x-p.x,top.z-p.z)<2.25)return;
      }
      b.cone(ground,.42,.32,top.y,10,0xf5fcff);
      b.cone(ground,.87,.78,1.5,10,0x2c7794);
      b.cone(ground.clone().addScaledVector(up,1.5),.74,.55,.5,10,0xfafdfb);
      b.cone(top.clone().addScaledVector(up,-.86),.39,.72,.73,10,0x2872a2);
      b.ellipse(ground.clone().addScaledVector(up,.15),1.21,1.24,0xbff9f9);
      b.ellipse(ground.clone().addScaledVector(up,.16),1.06,1.1,0x149eba);
    };
    for(let d=1;d<len;d+=9.5)support(frame(track.sample(d)));
    // Checkerboard gantry frames the end of the user's actual stroke.
    let end=frames[steps];
    for(let x of [-2.08,2.08])block(b,end,x,1.81,0,.18,4.65,.21,0xf9fcff);
    block(b,end,0,4.22,0,4.65,1.08,.14,0xfffbf1);
    for(let i=0;i<14;i++)for(let j=0;j<3;j++){
      if((i+j)%2===0)block(b,end,(i-6.5)*.317,4.22+(j-1)*.312,-.083,.319,.315,.036,0x173458);
    }
    return b.mesh();
  }
  window.SeasideRide=class {
    constructor(canvas){
      this.gpu=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
      const scene=this.scene=new T.Scene();
      scene.fog=new T.FogExp2(0xc1ecfc,.00365);
      this.camera=new T.PerspectiveCamera(62,1,.055,700);
      this.sky=skyAndSea(scene);this.move=buildScenery(scene);
    }
    resize(w,h,dpr){
      this.gpu.setPixelRatio(min(dpr,1.8,Math.sqrt(3200000/(w*h))));
      this.gpu.setSize(w,h,false);
      this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    }
    setTrack(track){
      if (this.path) {this.scene.remove(this.path);this.path.geometry.dispose();this.path.material.dispose()}
      this.track=track;this.path=rails(track);this.scene.add(this.path);this.move.clearPath(track);
    }
    render(d,t,riding,blend=riding?1:0){
      const camera=this.camera,tr=this.track;
      const s=frame(tr.sample(d));
      const fov = min(90,60+max(0,1.52-camera.aspect)*27)+blend*(6+min(10,tr.sample(d).speed*.31));
      if(abs(camera.fov-fov)>.045){camera.fov=fov; camera.updateProjectionMatrix()}
      const near=frame(tr.sample(d+1.8)),far=frame(tr.sample(d+4.3));
      const u=s.u.clone().lerp(near.u,.2).normalize();
      let gaze=s.f.clone().lerp(near.f,.22).lerp(far.f,.095).normalize();
      const editLook=s.f.clone().setY(0);
      if(editLook.lengthSq()<.1)editLook.copy(s.r).cross(up).negate().setY(0);
      const slope=Math.sign(s.f.y)*max(0,abs(s.f.y)-.18);
      editLook.normalize().multiplyScalar(Math.sqrt(1-slope*slope)).addScaledVector(up,slope-.134).normalize();
      gaze.addScaledVector(u,-.118);
      const viewUp=up.clone().lerp(u,blend).normalize();
      const rideEye=pos(s,0,1.39);
      const editEye=s.p.clone().addScaledVector(up,1.46);
      camera.position.copy(editEye.lerp(rideEye,blend));
      camera.up.copy(viewUp);
      camera.lookAt(camera.position.clone().add(editLook.lerp(gaze,blend)));
      this.sky(camera,t);this.move(t);this.gpu.render(this.scene,camera);
    }
  };
})();
