// v1: two 12-bit coordinates per point, in pen order, plus a checksum.
// The fragment is portable and never sent to the game server.
(function(root){
  'use strict';
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const maxPoints=400, maxValue=4095;
  const quantize=x=>Math.round(Math.max(0,Math.min(1,x))*maxValue);

  // Split the largest remaining deviation first. A closed loop has a zero
  // length chord initially, so its most distant point is retained as well.
  function simplify(line){
    const keep=new Set([0,line.length-1]), candidates=[];
    function segment(i,j){
      if(j<=i+1)return;
      const a=line[i],b=line[j], dx=b.x-a.x,dy=b.y-a.y;
      const len2=dx*dx+dy*dy;
      let split=-1,best=.21**2;
      for(let k=i+1;k<j;k++){
        const x=line[k].x-a.x,y=line[k].y-a.y;
        const t=len2?Math.max(0,Math.min(1,(x*dx+y*dy)/len2)):0;
        const dist2=(x-dx*t)**2+(y-dy*t)**2;
        if(dist2>best){best=dist2;split=k}
      }
      if(split!==-1)candidates.push({i,j,split,best});
    }
    segment(0,line.length-1);
    while(candidates.length&&keep.size<maxPoints){
      let largest=0;
      for(let i=1;i<candidates.length;i++)
        if(candidates[i].best>candidates[largest].best)largest=i;
      const [{i,j,split}]=candidates.splice(largest,1);
      keep.add(split);segment(i,split);segment(split,j);
    }
    return line.filter((_,i)=>keep.has(i));
  }
  function checksum(s){
    let crc=0xffff;
    for(let i=0;i<s.length;i++){
      crc^=s.charCodeAt(i)<<8;
      for(let j=0;j<8;j++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;
    }
    return crc.toString(16).padStart(4,'0');
  }
  function encode(line){
    if(line.length<2)return '';
    const pts=line.map(p=>({x:p.x*216,y:p.y*58}));
    const pack=n=>alphabet[n>>6]+alphabet[n&63];
    let body='1',last='';
    for(const p of simplify(pts)){
      const pair=pack(quantize(p.x/216))+pack(quantize(p.y/58));
      if(pair!==last)body+=pair;
      last=pair;
    }
    return body.length<9?'':body+checksum(body);
  }
  function decode(code){
    if(typeof code!=='string'||code.length<13||code.length>maxPoints*4+5||
       (code.length-5)%4||!/^1[A-Za-z0-9_-]+$/.test(code))return null;
    const body=code.slice(0,-4);
    if(checksum(body)!==code.slice(-4))return null;
    const value=i=>(64*alphabet.indexOf(body[i])+alphabet.indexOf(body[i+1]))/maxValue;
    const line=[];
    for(let i=1;i<body.length;i+=4){
      const p={x:value(i),y:value(i+2)},last=line.at(-1);
      if(last&&last.x===p.x&&last.y===p.y)return null;
      line.push(p);
    }
    return line;
  }
  root.RideLink={encode,decode};
})(typeof window==='undefined'?globalThis:window);
