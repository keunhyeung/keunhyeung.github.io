/* Orthographic machine drawing. Coordinates are in the 1100 × 760 plate space. */
(function () {
  "use strict";
  const tau = Math.PI * 2;
  // The middle ring is the small synchronizer between two large, thick gears.
  // The ring is toothed on both sides. Its 40 outer teeth fit the socket in the silver gear's front face,
  // and its 32 inner teeth take the toothed hub that reaches out from the back of the blue gear.
  const specs = [
    {x:-330,w:108,r:222,n:36,d:16,inner:100,holes:6,hr:24,hole:161,kind:"silver",
      socket:{r:131.6,n:40,d:6,deep:20}},
    {x:0,w:24,r:130,n:40,d:6,inner:87,spline:{n:32,d:6},kind:"orange"},
    {x:330,w:106,r:210,n:34,d:16,inner:98,holes:5,hr:24,kind:"blue",
      hub:{r:86,n:32,d:6,len:120}}
  ];
  const metals = {
    silver: {
      stops:["#333d49","#83909e","#e9f3ff","#ffffff","#a2b1bf","#515d6a",
        "#242c36","#475463","#a5b7c7","#edf8ff","#ffffff","#a6b8c9",
        "#596777","#b3c4d1","#34404d"],
      low:[18,25,34], high:[220,235,247], rim:"#dce9f5",
      groove:"#303b47", edge:"#c7d7e5", glint:"#f3fbff", glow:null,
      wall:[[0,.74],[.16,.86],[.32,.98],[.5,1.1],[.66,1.2],[.8,1.3],[.91,1.4],[.965,1.9]],
      bore:[[0,.6],[.35,.85],[.7,1.1],[.96,1.7]]
    },
    orange: {
      stops:["#54200e","#a13b16","#ff9a4a","#ffd0a0","#ff762f","#b53f0b",
        "#692309","#b83e0a","#fa651c","#ffb465","#ffdbab","#ff762f",
        "#ad3909","#f68837","#8e2e0e"],
      low:[48,15,5], high:[255,137,52], rim:"#ffd1a0",
      groove:"#702709", edge:"#ffae65", glint:"#ffe0a7", glow:"#ff762f"
    },
    blue: {
      stops:["#102556","#184eac","#62a9ff","#c1e4ff","#2884ff","#1646b8",
        "#101e58","#183c99","#1d77ed","#60baff","#bce6ff","#2884ff",
        "#1647ac","#398fff","#142c69"],
      low:[8,19,65], high:[75,154,255], rim:"#8bc8ff",
      groove:"#15265d", edge:"#5ba6ff", glint:"#c3e8ff", glow:"#2884ff",
      wall:[[0,.74],[.16,.86],[.32,.98],[.5,1.1],[.66,1.2],[.8,1.3],[.91,1.4],[.965,1.9]],
      bore:[[0,.6],[.35,.85],[.7,1.1],[.96,1.7]]
    }
  };
  // The hub is brightest at its free end and falls into the blue gear's shadow.
  const hubMetal={...metals.blue,wall:[[0,1.75],[.035,1.3],[.12,1.16],[.34,1],[.56,.82],[.76,.62],[.9,.46]]};
  const stopsAt=[0,.10,.19,.23,.27,.36,.47,.55,.62,.67,.70,.74,.83,.91,1];
  function proj(x,r,t) {
    const y=r*Math.sin(t), z=r*Math.cos(t);
    return [550+x+.46*z,380-.20*x+.94*y+.12*z];
  }
  function depth(x,r,t) {
    return .44*x+.22*r*Math.sin(t)-.95*r*Math.cos(t);
  }
  function circle(r,n=112) {
    return Array.from({length:n},(_,i)=>[tau*i/n,r]);
  }
  function teeth(r,n,d) {
    const a=[];
    for(let i=0;i<n;i++)
      for(const [f,v] of [[0,r-d],[.17,r-d],[.29,r],[.69,r],[.81,r-d]])
        a.push([tau*(i+f)/n,v]);
    return a;
  }
  const shapes = specs.map(s=>({
    outer:s.n?teeth(s.r,s.n,s.d):circle(s.r,128),
    inner:s.kind==="blue"?teeth(s.inner+3,32,5):s.spline?teeth(s.inner,s.spline.n,s.spline.d):circle(s.inner),
    socket:s.socket&&teeth(s.socket.r,s.socket.n,s.socket.d),
    hub:s.hub&&teeth(s.hub.r,s.hub.n,s.hub.d)
  }));
  function addPoly(path,pts) {
    path.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++) path.lineTo(pts[i][0],pts[i][1]);
    path.closePath();
  }
  function polygon(ctx,pts,fill,stroke,width) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.closePath();
    if(fill) {ctx.fillStyle=fill;ctx.fill();}
    if(stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function points(x,shape,angle) {
    return shape.map(([t,r])=>proj(x,r,t+angle));
  }
  function ringPath(x,outer,inner,angle) {
    const p=new Path2D();
    addPoly(p,points(x,outer,angle));
    addPoly(p,points(x,inner,angle));
    return p;
  }
  function ringLine(ctx,x,r,color,width=.8) {
    ctx.beginPath();
    for(let i=0;i<=112;i++) {
      const p=proj(x,r,tau*i/112);
      if(i===0) ctx.moveTo(...p); else ctx.lineTo(...p);
    }
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  // A studio reflection map, projected onto each machined face.
  function faceMetal(ctx,x,r,metal) {
    const a=proj(x,r,-2.35), b=proj(x,r,.79);
    const g=ctx.createLinearGradient(...a,...b);
    metal.stops.forEach((col,i)=>g.addColorStop(stopsAt[i],col));
    return g;
  }
  function bevel(ctx,x,outer,inner,metal) {
    const p=ringPath(x,circle(outer),circle(inner),0);
    ctx.fillStyle=faceMetal(ctx,x,outer,metal);ctx.fill(p,"evenodd");
    ringLine(ctx,x+.1,outer,metal.rim,.75);
    ringLine(ctx,x+.1,inner,metal.groove,1.15);
  }
  function shade(t,metal,facet=0,gain=1) {
    // Environment reflections sweep around the cylindrical tooth flanks.
    const v=Math.max(0,Math.min(1,.48+.25*Math.cos(t-.6)
      +.22*Math.cos(3*t+.8)+.16*Math.cos(7*t-.4)+facet));
    return "rgb("+metal.low.map((l,k)=>Math.min(255,Math.round((l+(metal.high[k]-l)*v)*gain))).join(",")+")";
  }
  function sideFaces(ctx,back,front,shape,angle,inner,metal) {
    const faces=[];
    for(let i=0;i<shape.length;i++) {
      const j=(i+1)%shape.length;
      const t=shape[i][0]+angle, t2=shape[j][0]+angle+(j===0?tau:0);
      const r=shape[i][1],r2=shape[j][1];
      const a=proj(back,r,t), b=proj(back,r2,t2);
      const c=proj(front,r2,t2), e=proj(front,r,t);
      const cross=(b[0]-a[0])*(e[1]-a[1])-(b[1]-a[1])*(e[0]-a[0]);
      if((cross<0)!==inner) continue;
      const mid=(t+t2)/2;
      const facet=r2===r?0:Math.sign(r2-r)*.22;
      faces.push({z:depth((back+front)/2,(r+r2)/2,mid),
        p:[a,b,c,e],mid,facet,color:shade(mid,metal,facet)});
    }
    faces.sort((a,b)=>a.z-b.z);
    const surface=new Path2D();
    for(const f of faces) {
      if(metal.wall) {
        // Thick walls darken toward the back edge and keep a thin highlight on the front rim.
        const [a,b,c,e]=f.p, at=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u];
        (inner?metal.bore:metal.wall).forEach(([u,gain],k)=>{
          const col=shade(f.mid,metal,f.facet,gain);
          if(k) polygon(ctx,[at(a,e,u),at(b,c,u),c,e],col);
          else polygon(ctx,f.p,col,col,.65);
        });
        continue;
      }
      polygon(ctx,f.p,f.color,f.color,.65);
      addPoly(surface,f.p);
    }
    if(!faces.length||metal.wall) return;
    // Narrow reflected strips across the extrusion give each flank a polished edge.
    const a=proj(back,0,0), b=proj(front,0,0);
    const sheen=ctx.createLinearGradient(...a,...b);
    const stops=metal===metals.orange ? [
      [0,"rgba(255,188,113,.65)"],[.05,"rgba(255,117,43,.20)"],
      [.18,"rgba(34,8,0,.38)"],[.40,"rgba(255,132,52,.16)"],
      [.70,"rgba(255,166,73,.35)"],[.87,"rgba(47,11,0,.26)"],
      [1,"rgba(255,200,126,.66)"]
    ] : metal===metals.blue ? [
      [0,"rgba(149,210,255,.76)"],[.045,"rgba(71,154,255,.28)"],
      [.16,"rgba(6,14,64,.42)"],[.38,"rgba(35,112,255,.15)"],
      [.55,"rgba(101,180,255,.42)"],[.64,"rgba(179,226,255,.48)"],
      [.76,"rgba(12,23,85,.28)"],[.93,"rgba(45,106,255,.24)"],
      [1,"rgba(135,202,255,.7)"]
    ] : [
      [0,"rgba(239,249,255,.72)"],[.045,"rgba(176,204,229,.22)"],
      [.16,"rgba(8,14,24,.38)"],[.38,"rgba(160,195,220,.12)"],
      [.55,"rgba(235,247,255,.35)"],[.64,"rgba(242,251,255,.46)"],
      [.76,"rgba(21,30,43,.22)"],[.93,"rgba(135,160,185,.2)"],
      [1,"rgba(238,248,255,.65)"]
    ];
    for(const [at,col] of stops) sheen.addColorStop(at,col);
    ctx.fillStyle=sheen;ctx.fill(surface);
  }
  function faceMark(ctx,x,r,t,kind) {
    const p=[proj(x,r-17,t-.016),proj(x,r-3,t-.016),
      proj(x,r-3,t+.016),proj(x,r-17,t+.016)];
    const metal=metals[kind];
    polygon(ctx,p,kind==="orange"?metal.glint:metal.groove,metal.rim,.8);
  }
  function glint(ctx,x,r,t,metal) {
    ctx.beginPath();
    for(let i=0;i<=20;i++) {
      const p=proj(x,r,t-.10+i*.01);
      if(i===0) ctx.moveTo(...p); else ctx.lineTo(...p);
    }
    ctx.strokeStyle=metal.glint;ctx.lineWidth=1.65;ctx.stroke();
  }
  // hidden: the part of the gear behind this position sits inside another gear and is not drawn.
  function drawGear(ctx,s,shape,x,angle,emphasis,hidden=-Infinity) {
    const back=x-s.w/2,front=x+s.w/2,metal=metals[s.kind];
    const open=shape.socket||shape.inner, lip=s.socket?s.socket.r-1:s.inner;
    if(s.hub) {
      // The hub reaches toward the ring. What has gone into the ring is not drawn.
      const end=Math.max(back-s.hub.len,hidden);
      sideFaces(ctx,end,back,shape.hub,angle,false,hubMetal);
    }
    sideFaces(ctx,s.hub?back:Math.max(back,hidden),front,shape.outer,angle,false,metal);
    sideFaces(ctx,back,front-(s.socket?s.socket.deep:0),shape.inner,angle,true,metal);
    if(s.socket) {
      // The floor of the socket, then its toothed wall. The front face covers whatever lies behind it.
      const floor=front-s.socket.deep, f=ringPath(floor,circle(s.socket.r+2),shape.inner,angle);
      ctx.fillStyle=faceMetal(ctx,floor,s.r,metal);ctx.fill(f,"evenodd");
      ctx.fillStyle="rgba(9,14,21,.62)";ctx.fill(f,"evenodd");
      ringLine(ctx,floor+.1,s.inner,metal.edge,.8);
      sideFaces(ctx,floor,front,shape.socket,angle,true,metal);
    }
    const p=ringPath(front,shape.outer,open,angle);
    if(metal.glow) {
      ctx.save();
      ctx.shadowColor=metal.glow;ctx.shadowBlur=10+22*emphasis;
      ctx.strokeStyle=metal.glow;ctx.lineWidth=1.4+2.4*emphasis;ctx.stroke(p);
      ctx.restore();
    }
    ctx.fillStyle=faceMetal(ctx,front,s.r,metal);ctx.fill(p,"evenodd");
    ctx.strokeStyle=metal.groove;ctx.lineWidth=2;ctx.stroke(p);
    ctx.strokeStyle=metal.edge;ctx.lineWidth=.65;ctx.stroke(p);
    const rim=s.r-s.d;
    bevel(ctx,front+.15,rim-2,rim-5,metal);
    ringLine(ctx,front+.2,rim-7,metal.groove,1.25);
    ringLine(ctx,front+.2,rim-9,metal.rim,.75);
    if(!s.socket) {
      ringLine(ctx,front+.2,s.inner+7,metal.groove,1.5);
      bevel(ctx,front+.25,s.inner+5,s.inner+2,metal);
    }
    if(s.holes) {
      const count=s.holes, hr=s.hr;
      const rad=s.hole||(s.r-s.d+s.inner)/2;
      for(let j=0;j<count;j++) {
        const t=tau*(j+.2)/count+angle;
        const cy=rad*Math.sin(t),cz=rad*Math.cos(t);
        function hole(radius,dx) {
          const pts=[];
          for(let k=0;k<32;k++) {
            const a=tau*k/32, yy=cy+radius*Math.sin(a),zz=cz+radius*Math.cos(a);
            pts.push([550+front+dx+.46*zz,380-.2*(front+dx)+.94*yy+.12*zz]);
          }
          return pts;
        }
        polygon(ctx,hole(hr+1.8,.35),metal.rim,metal.groove,.7);
        polygon(ctx,hole(hr,.5),"#101821",metal.groove,.75);
        polygon(ctx,hole(hr*.63,.6),metal.groove,null,0);
      }
    }
    glint(ctx,front+.4,rim-4,-2.25,metal);
    glint(ctx,front+.4,lip+5,.62,metal);
    faceMark(ctx,front+.5,rim,angle+.35,s.kind);
  }
  window.drawSynchronizer=function(ctx,angles,shifts,emphasis) {
    // emphasis (0..1) raises the glow of the middle ring while it holds the gears in step.
    const lift=Math.max(0,Math.min(1,emphasis||0));
    ctx.save();
    try {
      ctx.lineJoin="round";ctx.lineCap="round";
      ctx.save();
      ctx.globalAlpha=.35;ctx.strokeStyle="#8294a5";ctx.lineWidth=.8;
      ctx.setLineDash([12,5,2,5]);ctx.beginPath();
      ctx.moveTo(68,476);ctx.lineTo(1032,283);ctx.stroke();ctx.restore();
      const order=specs.map((s,i)=>({s,i,x:s.x+(shifts[i]||0)})).sort((a,b)=>a.x-b.x);
      const front=i=>specs[i].x+(shifts[i]||0)+specs[i].w/2;
      // The ring slides into the silver gear, and the blue gear's hub slides into the ring.
      const cover={orange:front(0),blue:front(1)};
      for(const {s,i,x} of order)
        drawGear(ctx,s,shapes[i],x,angles[i]||0,s.kind==="orange"?lift:0,cover[s.kind]);
    } finally {ctx.restore();}
  };
})();
