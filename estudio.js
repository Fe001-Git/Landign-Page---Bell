/* Estúdio 3D do "Meu Book".
   Medidas em metros. A visita começa do lado de fora da porta, entra, as luzes acendem
   e a foto aparece no painel. Depois disso a cena só é redesenhada quando algo muda. */
import * as T from './three.min.js';

const ease=k=>k<0?0:k>1?1:k*k*(3-2*k);
const faixa=(t,a,b)=>ease((t-a)/(b-a));
const DUR=5.2;
const PAINEL={w:1.5,h:2.3,z:-2.2,foto:1.28,cy:1.38};

/* ---------- texturas desenhadas em código ---------- */
function tela(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c}
let semente=7;const rnd=()=>(semente=(semente*16807)%2147483647)/2147483647;
function ruido(tam,base,amp,manchas){
  return tela(tam,tam,(g,w,h)=>{
    g.fillStyle=`rgb(${base},${base},${base})`;g.fillRect(0,0,w,h);
    for(let i=0;i<manchas;i++){const x=rnd()*w,y=rnd()*h,r=20+rnd()*tam*.2,v=rnd()>.5?255:0;
      for(const dx of [-w,0,w])for(const dy of [-h,0,h]){const q=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);q.addColorStop(0,`rgba(${v},${v},${v},${amp*.004})`);q.addColorStop(1,`rgba(${v},${v},${v},0)`);g.fillStyle=q;g.fillRect(x+dx-r,y+dy-r,2*r,2*r)}}
    const d=g.getImageData(0,0,w,h),p=d.data;for(let i=0;i<p.length;i+=4){const n=(rnd()-.5)*amp;p[i]+=n;p[i+1]+=n;p[i+2]+=n}g.putImageData(d,0,0);
  });
}
function tex(c,rx,ry,cor){const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;if(cor)t.colorSpace=T.SRGBColorSpace;return t}
function madeira(){return tela(512,1024,(g,w,h)=>{
  g.fillStyle='#6d4a33';g.fillRect(0,0,w,h);
  for(let i=0;i<420;i++){const x=rnd()*w,a=.03+rnd()*.09;g.strokeStyle=rnd()>.45?`rgba(38,20,10,${a})`:`rgba(190,140,100,${a})`;g.lineWidth=.6+rnd()*2.6;g.beginPath();const f=rnd()*6,m=3+rnd()*7;for(let y=0;y<=h;y+=32)g.lineTo(x+Math.sin(y/210+f)*m,y);g.stroke()}
})}
/* sombra de contato: mancha escura e suave sob os objetos */
let manchaTex;function contato(pai,x,z,w,d,op=.5){
  manchaTex??=new T.CanvasTexture(tela(128,128,g=>{const q=g.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(0,0,0,1)');q.addColorStop(.45,'rgba(0,0,0,.5)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}));
  const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:manchaTex,transparent:true,opacity:op,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  m.rotation.x=-Math.PI/2;m.position.set(x,.006,z);pai.add(m);
}

export async function criarEstudio({canvas,palco,fotos,indice=0,semAnimacao=false,aoTocarPainel,aoTerminar,aoPerder}){
  const r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02;
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false;
  T.RectAreaLightUniformsLib.init();
  const cena=new T.Scene();cena.background=new T.Color('#0b0a0a');
  const pm=new T.PMREMGenerator(r);cena.environment=pm.fromScene(new T.RoomEnvironment(),.03).texture;pm.dispose();
  const cam=new T.PerspectiveCamera(35,1,.05,40);

  /* ---------- materiais ---------- */
  const std=(o)=>new T.MeshStandardMaterial(o);
  const M={
    parede:std({color:'#a79f97',roughness:.95,bumpMap:tex(ruido(512,128,26,50),3,2),bumpScale:.6}),
    fora:std({color:'#4a3d3b',roughness:.9,bumpMap:tex(ruido(512,128,40,70),2.4,1.6),bumpScale:1.4}),
    piso:std({color:'#8d857d',roughness:.38,map:tex(ruido(1024,226,12,130),2,2.6,true),roughnessMap:tex(ruido(512,190,30,90),2,3)}),
    pisoFora:std({color:'#5d5148',roughness:.6,map:tex(ruido(512,215,16,60),2,1,true)}),
    papel:std({color:'#d3b3a9',roughness:.97,side:T.DoubleSide}),
    preto:std({color:'#17171a',roughness:.48,metalness:.25}),
    borracha:std({color:'#101012',roughness:.85,bumpMap:tex(ruido(256,128,90,0),2,2),bumpScale:1}),
    corpo:std({color:'#141416',roughness:.62,metalness:.1,bumpMap:tex(ruido(256,128,60,0),3,3),bumpScale:.35}),
    aco:std({color:'#b9bbbf',roughness:.26,metalness:1}),
    latao:std({color:'#c79a5c',roughness:.28,metalness:1}),
    branco:std({color:'#f7f5f2',roughness:.7}),
    porta:std({color:'#ffffff',map:tex(madeira(),1,1,true),roughness:.5}),
    batente:std({color:'#2a2221',roughness:.55}),
    prata:std({color:'#c9c9cc',roughness:.4,metalness:.8,side:T.DoubleSide}),
    tecido:std({color:'#1b1b1d',roughness:.9,side:T.DoubleSide}),
    luzTeto:[0,1,2].map(()=>new T.MeshBasicMaterial({color:'#000'})),
    difusor:new T.MeshBasicMaterial({color:'#000'})
  };
  const caixa=(p,w,h,d,m,x,y,z,s=true)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=s;o.receiveShadow=true;p.add(o);return o};
  const macia=(p,w,h,d,rr,m,x,y,z)=>{const o=new T.Mesh(new T.RoundedBoxGeometry(w,h,d,4,rr),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
  const tubo=(p,a,b,ra,m,rb=ra)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),L=A.distanceTo(B);const o=new T.Mesh(new T.CylinderGeometry(rb,ra,L,20),m);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());o.castShadow=o.receiveShadow=true;p.add(o);return o};
  const roda=(p,ra,rb,h,m,x,y,z,seg=48)=>{const o=new T.Mesh(new T.CylinderGeometry(ra,rb,h,seg),m);o.rotation.x=Math.PI/2;o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};

  /* ---------- sala ---------- */
  const sala=new T.Group();cena.add(sala);
  const L=9,P0=-3.3,P1=4.2,H=3.5;
  const plano=(w,h,m,x,y,z,rx,ry)=>{const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.set(rx,ry,0);o.receiveShadow=true;sala.add(o);return o};
  plano(L,P1-P0,M.piso,0,0,(P0+P1)/2,-Math.PI/2,0);
  plano(L,H,M.parede,0,H/2,P0,0,0);
  plano(P1-P0,H,M.parede,-L/2,H/2,(P0+P1)/2,0,Math.PI/2);
  plano(P1-P0,H,M.parede,L/2,H/2,(P0+P1)/2,0,-Math.PI/2);
  plano(L,P1-P0,std({color:'#8f8a85',roughness:1}),0,H,(P0+P1)/2,Math.PI/2,0);
  caixa(sala,L,.12,.02,M.branco,0,.06,P0+.011,false);
  /* luminárias do teto */
  [-1.9,.2,2.3].forEach((z,i)=>{for(const x of [-1.5,1.5]){caixa(sala,1.3,.05,.16,M.preto,x,H-.17,z,false);const l=new T.Mesh(new T.PlaneGeometry(1.24,.11),M.luzTeto[i]);l.rotation.x=Math.PI/2;l.position.set(x,H-.197,z);sala.add(l);tubo(sala,[x-.5,H-.15,z],[x-.5,H,z],.004,M.aco);tubo(sala,[x+.5,H-.15,z],[x+.5,H,z],.004,M.aco)}});

  /* fundo infinito de papel: desce reto, faz a curva e avança no piso */
  {
    const LP=2.72,topo=2.95,zf=-2.75,R=.55,ate=-.75,pts=[];
    for(let i=0;i<=8;i++)pts.push([topo-(topo-R)*i/8,zf]);
    for(let i=1;i<=24;i++){const a=i/24*Math.PI/2;pts.push([R-R*Math.sin(a)+.004,zf+R-R*Math.cos(a)])}
    for(let i=1;i<=6;i++)pts.push([.004,zf+R+(ate-zf-R)*i/6]);
    const pos=[],uv=[],ix=[];pts.forEach(([y,z],i)=>{pos.push(-LP/2,y,z,LP/2,y,z);uv.push(0,i/pts.length,1,i/pts.length);if(i){const a=i*2;ix.push(a-2,a,a-1,a-1,a,a+1)}});
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setIndex(ix);g.computeVertexNormals();
    const papel=new T.Mesh(g,M.papel);papel.receiveShadow=true;sala.add(papel);
    caixa(sala,LP,.003,.004,std({color:'#c9b9b1',roughness:1}),0,.003,ate,false);
    const rolo=new T.Mesh(new T.CylinderGeometry(.062,.062,LP+.02,40),M.papel);rolo.rotation.z=Math.PI/2;rolo.position.set(0,topo+.02,zf-.055);rolo.castShadow=true;sala.add(rolo);
    tubo(sala,[-LP/2-.24,topo+.02,zf-.055],[LP/2+.24,topo+.02,zf-.055],.02,M.aco);
    for(const s of [-1,1]){const x=s*(LP/2+.2);tripe(sala,x,zf-.05,topo+.08,.3)}
  }
  /* suporte de luz com três pernas */
  function tripe(p,x,z,h,ab=.42){
    tubo(p,[x,.16,z],[x,h*.55,z],.017,M.preto);tubo(p,[x,h*.5,z],[x,h,z],.012,M.aco);
    macia(p,.05,.07,.05,.01,M.preto,x,h*.54,z);macia(p,.05,.05,.05,.01,M.preto,x,.5,z);
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3+.5,cx=Math.cos(a),cz=Math.sin(a);tubo(p,[x+cx*.015,.5,z+cz*.015],[x+cx*ab,.015,z+cz*ab],.009,M.preto);tubo(p,[x,.19,z],[x+cx*ab*.62,.2,z+cz*ab*.62],.006,M.preto);contato(p,x+cx*ab,z+cz*ab,.12,.12,.6)}
  }

  /* ---------- painel da foto, apoiado no chão ---------- */
  const fw=PAINEL.foto,fh=fw*1.25;
  const painel=new T.Group();painel.position.z=PAINEL.z;sala.add(painel);
  macia(painel,PAINEL.w,PAINEL.h,.06,.006,M.branco,0,PAINEL.h/2+.005,0);
  for(const s of [-1,1]){caixa(painel,.06,.03,.5,M.preto,s*.55,.015,-.02);contato(painel,s*.55,0,.2,.7,.5)}
  contato(painel,0,.03,1.9,.42,.55);
  const uf={a:{value:null},b:{value:null},ca:{value:new T.Vector2(1,1)},cb:{value:new T.Vector2(1,1)},k:{value:0},luz:{value:0}};
  const fotoMat=new T.ShaderMaterial({uniforms:uf,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D a,b;uniform vec2 ca,cb;uniform float k,luz;varying vec2 u;
    void main(){vec3 x=texture2D(a,(u-.5)*ca+.5).rgb,y=texture2D(b,(u-.5)*cb+.5).rgb;vec2 d=min(u,1.-u);float s=mix(.9,1.,smoothstep(0.,.02,min(d.x,d.y*1.25)));
    gl_FragColor=vec4(mix(vec3(.86,.84,.82),mix(x,y,k),clamp(luz,0.,1.))*s*min(1.,luz*1.6+LUZB),1.);
    #include <colorspace_fragment>
    }`.replace('LUZB','base').replace('uniform float k,luz;','uniform float k,luz,base;')});
  uf.base={value:0};
  const foto=new T.Mesh(new T.PlaneGeometry(fw,fh),fotoMat);foto.position.set(0,PAINEL.cy,.0315);painel.add(foto);
  {const e=.012,m=std({color:'#1d1a19',roughness:.4,metalness:.3});for(const s of [-1,1]){caixa(painel,e,fh+2*e,.014,m,s*(fw/2+e/2),PAINEL.cy,.034,false);caixa(painel,fw,e,.014,m,0,PAINEL.cy+s*(fh/2+e/2),.034,false)}}

  /* ---------- câmera no tripé, reta e centralizada, vista por trás ---------- */
  const cz=-.9,cy=.56;
  const camera=new T.Group();camera.position.set(0,cy,cz);sala.add(camera);
  const escala=1.5;camera.scale.setScalar(escala);
  macia(camera,.142,.092,.05,.012,M.corpo,0,.046,0);
  macia(camera,.034,.088,.066,.012,M.borracha,.062,.044,-.006);           /* empunhadura */
  macia(camera,.058,.034,.05,.01,M.corpo,-.004,.104,-.004);                 /* visor */
  macia(camera,.042,.024,.016,.007,M.borracha,-.004,.106,.026);             /* ocular */
  macia(camera,.028,.014,.004,.002,std({color:'#05060a',roughness:.08}),-.004,.106,.0335);
  caixa(camera,.022,.005,.026,M.aco,-.004,.1235,-.004);                     /* sapata */
  const disco=(x,y,z,ra,h,m)=>{const o=new T.Mesh(new T.CylinderGeometry(ra,ra,h,36),m);o.position.set(x,y,z);o.castShadow=true;camera.add(o)};
  disco(.05,.098,.004,.0125,.012,M.borracha);disco(.05,.105,.004,.0105,.003,M.aco);disco(-.052,.097,.004,.012,.01,M.borracha);
  macia(camera,.084,.06,.005,.003,std({color:'#060607',roughness:.15}),-.018,.043,.0265);
  const lcdMat=fotoMat.clone();lcdMat.uniforms={...uf,ca:{value:new T.Vector2()},cb:{value:new T.Vector2()}};
  const lcd=new T.Mesh(new T.PlaneGeometry(.074,.05),lcdMat);lcd.position.set(-.018,.043,.0292);camera.add(lcd);
  roda(camera,.0145,.0145,.005,M.borracha,.047,.046,.0275);roda(camera,.0055,.0055,.007,M.aco,.047,.046,.0275);
  [[.047,.071],[.037,.02],[.056,.02],[.034,.075]].forEach(([x,y])=>roda(camera,.0036,.0036,.004,M.preto,x,y,.0265,20));
  roda(camera,.036,.036,.03,M.aco,0,.047,-.038);roda(camera,.041,.039,.085,M.corpo,0,.047,-.09);roda(camera,.042,.042,.022,M.borracha,0,.047,-.085);roda(camera,.05,.042,.045,M.preto,0,.047,-.152);
  for(const s of [-1,1]){const t=new T.Mesh(new T.TorusGeometry(.007,.0016,10,24),M.aco);t.position.set(s*.073,.078,0);t.rotation.y=Math.PI/2;camera.add(t)}
  /* cabeça e pernas */
  {const y=cy,z=cz;macia(sala,.11,.016,.09,.004,M.aco,0,y-.009,z);macia(sala,.085,.05,.075,.012,M.preto,0,y-.043,z);
   const esf=new T.Mesh(new T.SphereGeometry(.036,32,24),M.aco);esf.position.set(0,y-.082,z);sala.add(esf);
   const anel=new T.Mesh(new T.CylinderGeometry(.042,.046,.05,40),M.preto);anel.position.set(0,y-.112,z);anel.castShadow=true;sala.add(anel);
   tubo(sala,[.045,y-.045,z],[.085,y-.045,z],.011,M.borracha);tubo(sala,[0,y-.13,z],[0,.24,z],.015,M.preto);macia(sala,.1,.05,.1,.016,M.preto,0,y-.155,z);
   [Math.PI/2,Math.PI/2+Math.PI*2/3,Math.PI/2+Math.PI*4/3].forEach(a=>{const c=Math.cos(a),s=Math.sin(a),yt=y-.155,q=.3,pt=f=>[c*(.04+q*f),yt*(1-f)+.018*f,z+s*(.04+q*f)];
     tubo(sala,pt(0),pt(.5),.0185,M.preto);tubo(sala,pt(.46),pt(.54),.022,M.borracha);tubo(sala,pt(.52),pt(.98),.0135,M.aco);tubo(sala,pt(.96),pt(1),.017,M.borracha);contato(sala,c*.34,z+s*.34,.16,.16,.7)});
   contato(sala,0,z,.9,.9,.22)}

  /* ---------- softbox grande, à direita ---------- */
  const luzG=new T.Group();sala.add(luzG);
  const sb=new T.Group();sb.position.set(1.5,1.66,-1.85);luzG.add(sb);sb.lookAt(-.75,1.2,-.62);
  {const w=1.02,h=1.42,d=.42,a=.13;
   const v=[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],[-a,-a,-d],[a,-a,-d],[a,a,-d],[-a,a,-d]];
   const g=new T.BufferGeometry(),q=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]],ps=[];q.forEach(([i,j,k,l])=>[i,j,k,i,k,l].forEach(n=>ps.push(...v[n])));g.setAttribute('position',new T.BufferAttribute(new Float32Array(ps),3));g.computeVertexNormals();
   const casca=new T.Mesh(g,M.tecido);casca.receiveShadow=true;sb.add(casca);
   const e=.035;for(const s of [-1,1]){caixa(sb,e,h+e,.07,M.tecido,s*w/2,0,.02,false);caixa(sb,w,e,.07,M.tecido,0,s*h/2,.02,false)}
   const dif=new T.Mesh(new T.PlaneGeometry(w-e,h-e),M.difusor);dif.position.z=.012;sb.add(dif);
   for(const [i,j] of [[0,4],[1,5],[2,6],[3,7]])tubo(sb,v[i],v[j],.006,M.aco);
   const cab=new T.Mesh(new T.CylinderGeometry(.085,.085,.3,40),M.preto);cab.rotation.x=Math.PI/2;cab.position.z=-d-.14;sb.add(cab);
   const an=new T.Mesh(new T.CylinderGeometry(.12,.12,.03,40),M.aco);an.rotation.x=Math.PI/2;an.position.z=-d;sb.add(an);
   sb.updateMatrixWorld();const c=new T.Vector3(0,0,-d-.14).applyMatrix4(sb.matrixWorld);
   tripe(luzG,c.x,c.z,c.y-.08,.45);macia(luzG,.05,.14,.05,.012,M.preto,c.x,c.y-.1,c.z);
   sb.traverse(o=>{o.castShadow=false});
  }
  /* rebatedor à esquerda, caixote e banqueta: equilibram a cena */
  {const g=new T.Group();g.position.set(-1.72,0,-1.65);g.rotation.y=.62;sala.add(g);
   macia(g,.95,2,.045,.004,M.branco,0,1.0,0);const b=macia(g,.95,2,.045,.004,M.branco,-.86,1.0,.37);b.rotation.y=.86;contato(g,0,0,1.2,.3,.5);contato(g,-.86,.37,1,.6,.35);
   const mad=std({color:'#c29a72',roughness:.7,bumpMap:tex(madeira(),.4,.3),bumpScale:.8});
   macia(sala,.5,.2,.32,.008,mad,-1.28,.1,-.75).rotation.y=.25;macia(sala,.5,.1,.32,.008,mad,-1.26,.25,-.76).rotation.y=.12;contato(sala,-1.28,-.75,.85,.6,.6)}

  /* ---------- entrada: parede, batente e porta ---------- */
  const ent=new T.Group();ent.position.z=P1;cena.add(ent);
  const PW=1.0,PH=2.16;
  caixa(ent,4,H,.16,M.fora,-PW/2-.06-2,H/2,0,false);caixa(ent,4,H,.16,M.fora,PW/2+.06+2,H/2,0,false);caixa(ent,PW+.13,H-PH-.06,.16,M.fora,0,(H+PH+.06)/2,0,false);
  for(const s of [-1,1])caixa(ent,.07,PH+.06,.22,M.batente,s*(PW/2+.03),(PH+.06)/2,0,false);
  caixa(ent,PW+.13,.07,.22,M.batente,0,PH+.035,0,false);
  {const o=new T.Mesh(new T.PlaneGeometry(9,4),M.pisoFora);o.rotation.x=-Math.PI/2;o.position.set(0,-.001,2);ent.add(o);
   for(const s of [-1,1])caixa(ent,3.9,.12,.02,M.batente,s*(PW/2+2.02),.06,.09,false)}
  const gira=new T.Group();gira.position.set(-PW/2,0,.02);ent.add(gira);
  const folha=new T.Group();folha.position.x=PW/2;gira.add(folha);
  macia(folha,PW-.008,PH-.01,.045,.004,M.porta,0,PH/2,0);
  for(const [y,h] of [[1.5,1.02],[.52,.72]]){const m=.014,w=.68;for(const s of [-1,1]){caixa(folha,m,h,.012,M.porta,s*w/2,y,.026,false);caixa(folha,w+m,m,.012,M.porta,0,y+s*h/2,.026,false)}
    const f=caixa(folha,w-.05,h-.05,.008,M.porta,0,y,.024,false);f.receiveShadow=true}
  const mac=new T.Group();mac.position.set(PW/2-.075,1.04,.028);folha.add(mac);
  macia(folha,.045,.2,.008,.003,M.latao,PW/2-.075,1.0,.026);roda(mac,.012,.014,.05,M.latao,0,0,.02);tubo(mac,[0,0,.045],[-.125,0,.045],.0095,M.latao);
  {const s=new T.Mesh(new T.SphereGeometry(.0095,20,16),M.latao);s.position.set(-.125,0,.045);mac.add(s);roda(folha,.008,.008,.006,M.preto,PW/2-.075,.94,.031,24)}
  for(const y of [.25,1.08,1.92])tubo(gira,[.0,y-.05,.028],[.0,y+.05,.028],.008,M.latao);
  /* plaquinha */
  await (document.fonts?.load?.('italic 500 120px "Cormorant Garamond"').catch(()=>{}));
  {const c=tela(1024,512,(g,w,h)=>{g.fillStyle='#d9b37c';g.fillRect(0,0,w,h);const q=g.createLinearGradient(0,0,w,h);q.addColorStop(0,'rgba(255,255,255,.25)');q.addColorStop(.5,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(80,40,0,.25)');g.fillStyle=q;g.fillRect(0,0,w,h);g.strokeStyle='rgba(50,28,16,.7)';g.lineWidth=5;g.strokeRect(30,30,w-60,h-60);g.fillStyle='#2c1a12';g.textAlign='center';g.font='italic 500 250px "Cormorant Garamond",Georgia,serif';g.fillText('Bell',w/2,275);g.font='500 62px "Hanken Grotesk",sans-serif';try{g.letterSpacing='18px'}catch(e){}g.fillText('MEU BOOK',w/2+9,400)});
   const o=new T.Mesh(new T.BoxGeometry(.34,.17,.012),[M.latao,M.latao,M.latao,M.latao,std({map:tex(c,1,1,true),roughness:.38,metalness:.55}),M.latao]);o.position.set(0,1.62,.036);folha.add(o)}

  /* ---------- luzes (sempre as mesmas, só muda a força: evita travar ao acender) ---------- */
  const chave=new T.SpotLight('#fff1e4',0,9,.95,.9,1.6);chave.position.set(1.75,2.35,-.15);chave.target.position.set(-.1,1,-2.4);chave.castShadow=true;chave.shadow.mapSize.set(2048,2048);chave.shadow.bias=-.0004;chave.shadow.normalBias=.02;chave.shadow.radius=7;chave.shadow.camera.near=.3;cena.add(chave,chave.target);
  const area=new T.RectAreaLight('#fff3e8',0,1,1.4);area.position.copy(sb.position);area.quaternion.copy(sb.quaternion);area.rotateY(Math.PI);luzG.add(area);
  const teto=new T.PointLight('#fff6ec',0,14,1.4);teto.position.set(0,3.05,.9);cena.add(teto);
  const hemi=new T.HemisphereLight('#fffaf5','#8d7f74',0);cena.add(hemi);
  const corredor=new T.SpotLight('#ffd9ae',0,7,.75,.9,1.5);corredor.position.set(.35,3.3,P1+1.9);corredor.target.position.set(0,1.1,P1);cena.add(corredor,corredor.target);

  /* ---------- fotos ---------- */
  const cache=new Map(),carregador=new T.TextureLoader();
  const carregar=i=>{const s=fotos[i].src;if(!cache.has(s)){const p=carregador.loadAsync(s).then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=r.capabilities.getMaxAnisotropy();r.initTexture(t);return t});p.catch(()=>cache.delete(s));cache.set(s,p)}return cache.get(s)};
  const cobre=(v,t,asp)=>{const a=t.image.width/t.image.height;a>asp?v.set(asp/a,1):v.set(1,a/asp)};
  const por=(s,t)=>{uf[s].value=t;cobre(uf['c'+s].value,t,.8);cobre(lcdMat.uniforms['c'+s].value,t,.074/.05)};
  let atual=indice,pedido=0,troca=0;

  /* ---------- enquadramento ---------- */
  const fim={pos:new T.Vector3(0,1.3,3.7),alvo:new T.Vector3(0,1.06,-2.2),fov:35},ini={pos:new T.Vector3(0,1.5,P1+2.5),alvo:new T.Vector3(0,1.32,P1)};
  function medir(){
    const w=palco.clientWidth,h=palco.clientHeight;if(!w||!h)return false;
    r.setPixelRatio(Math.min(devicePixelRatio||1,2)*fator);r.setSize(w,h,false);cam.aspect=w/h;
    /* cabe o painel inteiro na altura e, na largura, o painel mais um pedaço do softbox */
    const dist=fim.pos.z-PAINEL.z,porAltura=2*Math.atan(1.53/dist),porLargura=2*Math.atan(1.17/dist/cam.aspect);
    const dx=cam.aspect<.85?-.42:cam.aspect<1.2?-.2:0;if(luzG.position.x!==dx){luzG.position.x=dx;r.shadowMap.needsUpdate=true}
    fim.fov=T.MathUtils.radToDeg(Math.max(porAltura,porLargura));return true;
  }
  let fator=1,t=semAnimacao?DUR:0,rodando=false,ativo=false,ult=0,raf=0,vel=1,morto=false,lentos=0;
  const alvo=new T.Vector3();
  function pintar(){
    const k=x=>t>=DUR?1:x;
    mac.rotation.z=k(0)||(.62*(faixa(t,.15,.55)-faixa(t,1.0,1.4)));if(t>=DUR)mac.rotation.z=0;
    gira.rotation.y=1.62*faixa(t,.6,2.3);
    const m=faixa(t,.9,4.6);cam.position.lerpVectors(ini.pos,fim.pos,m);cam.position.y+=Math.sin(m*Math.PI*5)*.012*(1-m)*(m>0?1:0);
    alvo.lerpVectors(ini.alvo,fim.alvo,faixa(t,.6,3.6));cam.lookAt(alvo);
    const f0=Math.max(38,Math.min(62,T.MathUtils.radToDeg(2*Math.atan(.78/2.5/cam.aspect))));cam.fov=f0+(fim.fov-f0)*m;cam.updateProjectionMatrix();
    ent.visible=cam.position.z>P1-.6;
    const pisca=(a)=>{const q=(t-a)/.32;return t>=DUR?1:q<0?0:q<.18?.7:q<.34?.15:Math.min(1,q)};
    const l=[2.75,2.4,2.05].map(pisca),s=pisca(3.2),med=(l[0]+l[1]+l[2])/3;
    M.luzTeto.forEach((x,i)=>x.color.setScalar(.03+2.4*l[i]));M.difusor.color.setRGB(.05+1.5*s,.05+1.44*s,.05+1.36*s);
    teto.intensity=3.4*med;hemi.intensity=.05+.22*med;cena.environmentIntensity=.05+.2*med;
    chave.intensity=26*s;area.intensity=3.4*s;corredor.intensity=30*(1-faixa(t,2.6,4));
    uf.luz.value=faixa(t,3.7,4.7);uf.base.value=.04+.96*Math.max(med*.75,s);uf.k.value=troca?ease(troca):uf.k.value;
    r.render(cena,cam);
  }
  function quadro(now){
    raf=0;if(morto||!ativo){rodando=false;return}
    const bruto=now-(ult||now);ult=now;const dt=Math.min(bruto,50)/1000;let segue=false;
    if(t<DUR){t=Math.min(DUR,t+dt*vel);segue=true;
      if(bruto>45&&++lentos===8&&fator===1){fator=.6;medir()}
      if(t>=DUR){if(fator!==1){fator=1;medir()}aoTerminar?.()}}
    if(troca>0&&troca<1){troca=Math.min(1,troca+dt*2.4);segue=true;if(troca===1){pintar();por('a',uf.b.value);uf.k.value=0;troca=0}}
    pintar();
    if(segue)raf=requestAnimationFrame(quadro);else rodando=false;
  }
  function pedir(){if(!ativo||morto||rodando)return;rodando=true;ult=0;raf=requestAnimationFrame(quadro)}

  const t0=await carregar(atual);por('a',t0);por('b',t0);
  medir();ent.visible=true;r.shadowMap.needsUpdate=true;
  await r.compileAsync(cena,cam);pintar();r.shadowMap.needsUpdate=false;
  if(semAnimacao)aoTerminar?.();
  const obs=new ResizeObserver(()=>{if(!morto&&medir())rodando||pintar()});obs.observe(palco);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();morto=true;cancelAnimationFrame(raf);obs.disconnect();aoPerder?.()});

  const raio=new T.Raycaster(),pt=new T.Vector2();
  const noPainel=e=>{const b=canvas.getBoundingClientRect();pt.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);raio.setFromCamera(pt,cam);return raio.intersectObject(foto).length>0};
  return{
    get pronto(){return t>=DUR},
    ativar(v){ativo=v;if(v)pedir();else{cancelAnimationFrame(raf);rodando=false}},
    acelerar(){if(t<DUR)vel=3.2},
    pular(){t=DUR;fator=1;medir();pintar();aoTerminar?.()},
    tocar(e){if(t<DUR){vel=3.2;return}if(noPainel(e))aoTocarPainel?.()},
    sobre:e=>t>=DUR&&noPainel(e),
    async mostrar(i){
      const meu=++pedido;const tx=await carregar(i);if(meu!==pedido||morto)return;
      if(troca>0)por('a',uf.b.value);atual=i;por('b',tx);
      if(semAnimacao||!ativo){por('a',tx);uf.k.value=0;troca=0;pintar()}else{uf.k.value=0;troca=.001;pedir()}
      carregar((i+1)%fotos.length).catch(()=>{});
    }
  };
}
