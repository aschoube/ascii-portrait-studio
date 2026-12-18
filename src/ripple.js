export function displacement(x,y,time,waves){
  let dx=0,dy=0;
  for(const wave of waves){
    const age=time-wave.time;
    if(age<=0||age>=2.4)continue;
    const vx=x-wave.x,vy=y-wave.y,r=Math.hypot(vx,vy);
    if(r<.01)continue;
    const front=age*145,band=(r-front)/48;
    const attack=Math.min(1,age/.09);
    const amplitude=14*Math.sin((r-front)/17)*Math.exp(-band*band)*Math.exp(-age*1.7)*attack;
    dx+=vx/r*amplitude;dy+=vy/r*amplitude;
  }
  const length=Math.hypot(dx,dy);
  if(length>26){dx*=26/length;dy*=26/length;}
  return {x:dx,y:dy};
}
