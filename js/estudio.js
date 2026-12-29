/* Meu Book: o estudio e UMA fotografia (img/estudio/cena-*.webp). Aqui so mudam a luz, o ponto de vista e as fotos do painel.
   O cenario e fixo e ja aparece aceso: sem entrada, sem aproximacao e sem balanco.
   Coordenadas sempre em pixels da cena original: 1600x894 deitada, 756x1344 em pe. Ver creditos-fotos.md. */
const lim=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,k)=>a+(b-a)*k,suave=k=>{k=lim(k,0,1);return k*k*(3-2*k)};

/* lampadas: [x, y, raio x, raio y, forca, hora de acender em segundos].
   foto: [centro x, centro y, altura].
   visor: tela da camera, [canto x, canto y, lado de cima x, y, lado esquerdo x, y]. */
const CENAS={
  pc:{w:1600,h:894,foco:[814,440],
    luz:[[435,190,150,260,1,.30],[671,260,170,330,1.5,.46],[973,260,170,330,1.5,.62],[1183,190,150,260,1,.78],[814,60,420,110,.7,.95],[1378,170,170,240,.6,1.05],
         [330,380,330,420,1.5,1.35],[1272,372,345,440,1.5,1.5],[1190,540,260,330,1,1.5],[1600,430,230,560,1.6,2.05],[814,800,700,190,1.2,1.4]],
    feixe:[[435,108],[671,110],[973,110],[1183,108]],brilho:[[302,345,60,210],[1280,371,66,226]],visor:[199.5,520.26,30.52,.44,.73,27.13],chao:705,fotos:[[814,392,404]]},
  cel:{w:756,h:1344,foco:[380,690],
    luz:[[151,470,90,190,1,.30],[298,540,110,240,1.5,.46],[483,540,110,240,1.5,.62],[609,470,90,190,1,.78],[378,260,330,130,1.2,.95],[726,430,90,160,.6,1.05],
         [120,620,220,330,1.5,1.35],[614,625,225,340,1.5,1.5],[560,730,170,240,1,1.5],[756,640,120,330,1.6,2.05],[378,1060,420,260,1.4,1.4]],
    feixe:[[151,393],[298,393],[483,393],[609,393]],brilho:[[114,606,34,120],[613,623,38,136]],visor:[91.41,733.78,27.5,.4,.66,24.44],chao:905,fotos:[[380,662,392]]}
};

const COMUM=`#version 300 es
precision highp float;
uniform sampler2D uCena,uProf;uniform vec2 uTam,uCentro,uVis,uOlhar,uFoco,uRes;uniform float uAvanco,uT,uTudo,uDisparo,uEscala,uSobra;
uniform vec4 uLuz[11];uniform vec2 uLuz2[11];
float luzes(vec2 q){if(uTudo>=1.)return 1.;float s=.10,l=.10*.16;for(int i=0;i<11;i++){vec2 d=(q-uLuz[i].xy)/uLuz[i].zw;float w=exp(-dot(d,d))*uLuz2[i].x;s+=w;l+=w*uLuz2[i].y;}return mix(l/s,1.,uTudo);}
float grao(){return fract(sin(dot(gl_FragCoord.xy+fract(uT*.37)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;}
/* onde cada ponto da tela cai na fotografia: o que esta perto anda mais que o painel */
vec2 ponto(vec2 s){vec2 q=uCentro+(s-.5)*uVis;float d=(texture(uProf,q/uTam).r-.502)*2.;d*=.6;return q-uOlhar*d-(q-uFoco)*d*uAvanco;}
vec3 cena(vec2 q){vec2 u=q/uTam;
  /* telas muito largas: so a parede das pontas se alarga */
  float m=40./uTam.x,k=m/(m+uSobra);if(uSobra>0.){if(u.x<m)u.x=m-(m-u.x)*k;if(u.x>1.-m)u.x=1.-m+(u.x-1.+m)*k;}/* abaixo da foto (so durante a entrada) o piso continua na mesma perspectiva */
  if(u.y>1.){if(uTam.x>uTam.y)u.x=.5+(u.x-.5)*max(.2,1.-2.77*(u.y-1.));else u.y=2.-u.y;}u.x=clamp(u.x,.001,.999);u.y=clamp(u.y,.001,.999);return texture(uCena,u,-.5).rgb;}
vec3 fim(vec3 c,vec2 s){vec2 v=(s-.5)*vec2(1.,.92);c*=1.-.30*smoothstep(.42,.80,length(v));c+=grao()*.007;return c;}
`;
const V_TELA=`#version 300 es
in vec2 a;out vec2 vS;void main(){vS=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}`;
const F_CENA=COMUM+`in vec2 vS;out vec4 o;uniform vec2 uFeixe[4];uniform vec4 uBrilho[2];uniform vec2 uAcesas;
uniform sampler2D uA,uB;uniform vec2 uRa,uRb;uniform float uK,uVisorLuz;uniform vec2 uVisor[3];
vec2 enche(vec2 f,vec2 r,float t){vec2 k=r.x>t?vec2(t/r.x,1.):vec2(1.,r.x/t);return vec2(.5,r.y)+(f-vec2(.5,r.y))*k;}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){vec2 q=ponto(vS);vec3 c=cena(q);float L=max(luzes(q),.17),b=dot(c,vec3(.3,.59,.11));
  c*=mix(L*L*.35+L*.65,1.,uTudo);
  /* a tela da camera mostra a mesma foto do painel, trocando junto */
  vec2 e1=uVisor[1],e2=uVisor[2],w=q-uVisor[0],f=vec2(w.x*e2.y-w.y*e2.x,w.y*e1.x-w.x*e1.y)/(e1.x*e2.y-e1.y*e2.x),px=max(fwidth(f),1e-5),dx=dFdx(f)*.6,dy=dFdy(f)*.6;
  if(uVisorLuz>0.&&f.x>-.05&&f.x<1.05&&f.y>-.05&&f.y<1.05){float t=length(e1)/length(e2);vec2 m=smoothstep(vec2(0.),px,f)*smoothstep(vec2(0.),px,1.-f);
    vec3 A=textureGrad(uA,enche(f,uRa,t),dx,dy).rgb,B=textureGrad(uB,enche(f,uRb,t),dx,dy).rgb;c=mix(c,mix(A,B,smoothstep(.3,.8,uK))*.95+c*.35,m.x*m.y*uVisorLuz);}
  /* disparo do flash: o branco do papel responde, o escuro quase nada */
  c*=1.+uDisparo*(.02+.05*smoothstep(.3,.8,b));
  /* nevoa viva nos feixes do teto */
  float h=0.;
  for(int i=0;i<4;i++){vec2 d=(q-uFeixe[i])*uEscala;float y=d.y;if(y>0.){float w=16.+y*.42;h+=exp(-d.x*d.x/(w*w))*exp(-y/190.)*uLuz2[i].y;}}
  /* a nevoa so e calculada onde ha feixe de luz */
  if(h>.02){float n=ruido(q*uEscala*.011+vec2(uT*.05,-uT*.09))*.6+ruido(q*uEscala*.027+vec2(-uT*.07,-uT*.05))*.4;c+=vec3(1.,.87,.74)*h*(n-.36)*.12;}
  /* halo das softboxes */
  float g=0.;for(int i=0;i<2;i++){vec2 d=(q-uBrilho[i].xy)/(uBrilho[i].zw*2.1);g+=exp(-dot(d,d)*1.5)*(i==0?uAcesas.x:uAcesas.y);}
  c+=vec3(1.,.9,.78)*g*(.05+.07*uDisparo);
  o=vec4(fim(c,vS),1.);}`;
/* uma foto no painel (ou o reflexo dela no papel do chao) */
const V_FOTO=`#version 300 es
in vec2 a;uniform vec4 uCaixa;uniform vec2 uCentro,uVis;uniform float uFolga;out vec2 vF;out vec2 vS;
void main(){vF=mix(vec2(-uFolga),vec2(1.+uFolga),a);vec2 q=uCaixa.xy+(vF-.5)*uCaixa.zw;vS=(q-uCentro)/uVis+.5;gl_Position=vec4(vS.x*2.-1.,1.-vS.y*2.,0.,1.);}`;
const F_FOTO=COMUM+`in vec2 vF;in vec2 vS;out vec4 o;uniform sampler2D uA,uB;uniform vec4 uCaixa;uniform vec2 uRa,uRb;uniform float uK,uRevela,uModo;
vec2 enche(vec2 f,vec2 r,float z){float t=uCaixa.z/uCaixa.w;vec2 k=r.x>t?vec2(t/r.x,1.):vec2(1.,r.x/t);return vec2(.5,r.y)+(f-vec2(.5,r.y))*k*z;}
void main(){vec2 q=uCaixa.xy+(vF-.5)*uCaixa.zw;vec3 papel=cena(q);float L=luzes(q),b=dot(papel,vec3(.3,.59,.11));
  /* o equipamento passa na frente da foto: so o papel claro recebe imagem */
  float livre=smoothstep(.36,.56,b);
  if(uModo>1.5){/* sombra de contato da foto da frente sobre as de tras */
    vec2 d=max(abs(vF-.5)-.5,0.)*uCaixa.zw;float s=exp(-length(d)/5.5)*smoothstep(-.02,.25,vF.y);o=vec4(.10,.06,.05,s*.20*livre*uRevela);return;}
  if(uModo>.5){/* luz da foto no papel do chao, bem desfocada */
    vec2 f=vec2(.5+(vF.x-.5)*.5,.62-vF.y*.2);vec3 c=mix(textureLod(uA,enche(clamp(f,0.,1.),uRa,1.),6.6).rgb,textureLod(uB,enche(clamp(f,0.,1.),uRb,1.),6.6).rgb,uK);
    vec2 d=(vF-vec2(.5,.42))*vec2(2.7,3.1);float m=exp(-dot(d,d))*smoothstep(0.,.25,vF.y)*smoothstep(1.,.75,vF.y)*smoothstep(0.,.15,vF.x)*smoothstep(1.,.85,vF.x);o=vec4(papel*mix(vec3(1.),c/max(.25,dot(c,vec3(.333))),.26)*mix(.4,1.,L),m*.36*livre*uRevela);o.rgb+=grao()*.007;return;}
  vec2 px=fwidth(vF);vec2 e=smoothstep(vec2(0.),px*1.2,vF)*smoothstep(vec2(0.),px*1.2,1.-vF);float borda=e.x*e.y;
  vec3 A=texture(uA,enche(vF,uRa,1.),-.6).rgb,B=texture(uB,enche(vF,uRb,1.+.035*(1.-uK)*(1.-uK)),-.6).rgb;
  /* a foto antiga clareia ate virar papel e a nova se revela, primeiro pelas luzes: os dois rostos nao se misturam */
  float l=dot(B,vec3(.3,.59,.11)),k=smoothstep(0.,1.,clamp((uK-.34)/.66*1.4-(1.-l)*.4,0.,1.)),s=smoothstep(0.,.5,uK);vec3 c=mix(mix(A,papel,s*.94),B,k);
  /* a foto recebe a luz do painel */
  c*=mix(1.,b*1.12,.30);c+=vec3(1.,.93,.86)*uDisparo*.03;c=mix(c*c*(3.-2.*c),c,.88);
  float r=smoothstep(0.,1.,clamp(uRevela*1.6-(1.-dot(c,vec3(.33)))*.6,0.,1.));
  o=vec4(fim(c*mix(.2,1.,L),vS),borda*livre*r);}`;

export function montar({palco,tela,fotos,inicio=[]}){
  const gl=tela.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"high-performance"});if(!gl||gl.isContextLost())throw new Error("sem webgl2");
  const prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
    gl.bindAttribLocation(p,0,"a");gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const x=gl.getActiveUniform(p,i).name;u[x.replace("[0]","")]=gl.getUniformLocation(p,x)}return{p,u}};
  const PC=prog(V_TELA,F_CENA),PF=prog(V_FOTO,F_FOTO);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const baixa=src=>new Promise((ok,nao)=>{const i=new Image();i.decoding="async";i.onload=()=>(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>ok(i));i.onerror=()=>nao(new Error("falta "+src));i.src=src});
  const textura=(img,mip)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip)gl.generateMipmap(gl.TEXTURE_2D);return t};

  const DURA=3.6,TROCA=.8; // luz cheia; segundos de uma foto virando a outra
  const est={luz:DURA,disparo:0};
  let corte=1;const dpr=()=>{const d=Math.min(devicePixelRatio||1,2),a=palco.clientWidth*palco.clientHeight;return Math.max(.75,Math.min(d,Math.sqrt(4.2e6/a))*corte)};
  const N=fotos.length,T=fotos.map(()=>null),cenas={};let nome="",C=null,W=1,H=1,vis=[1,1],centro=[0,0],vagas=[],sujo=true,relogio=0;
  /* durante a entrada as proximas fotos so baixam; vao para a placa de video quando as luzes firmam, para nada engasgar */
  let firmou;const firme=new Promise(r=>{firmou=r});
  const recentes=[];
  const solta=()=>{const usa=new Set(vagas.flatMap(v=>[v.a,v.b]));for(let k=0;k<recentes.length&&recentes.length>8;){const i=recentes[k];if(usa.has(i)||!T[i]||!T[i].t){k++;continue}gl.deleteTexture(T[i].t);T[i]=null;recentes.splice(k,1)}};
  const foto=i=>{const f=fotos[i],k=recentes.indexOf(i);if(k>=0)recentes.splice(k,1);recentes.push(i);solta();return T[i]||(T[i]={p:baixa(f.s).then(async im=>{if(!inicio.includes(i))await firme;T[i].t=textura(im,true);T[i].r=im.naturalWidth/im.naturalHeight;return T[i]}).catch(e=>{T[i]=null;throw e})})};
  const arquivo=n=>n==="pc"&&Math.max(palco.clientWidth,palco.clientHeight*1.79)*dpr()<1500?"pc-m":n;
  const pegaCena=n=>{const f=arquivo(n);return cenas[f]||(cenas[f]=Promise.all([baixa("img/estudio/cena-"+f+".webp"),baixa("img/estudio/prof-"+n+".webp")]).then(([a,b])=>({a:textura(a,true),b:textura(b,false),f})).catch(e=>{delete cenas[f];throw e}))};
  let G=null,pedida="",avisa=()=>{};
  /* cena nova (girou o aparelho, janela maior): entra inteira, so depois de baixada */
  const usa=n=>{const f=arquivo(n);if(f===pedida)return Promise.resolve();pedida=f;return pegaCena(n).then(g=>{if(pedida!==f)return;
    if(n!==nome){nome=n;C=CENAS[n];const antes=vagas;vagas=C.fotos.map((_,i)=>antes[i]||{a:inicio[i]??i,b:inicio[i]??i,k:1})}
    const velha=G;G=g;if(velha&&velha!==g){delete cenas[velha.f];gl.deleteTexture(velha.a);gl.deleteTexture(velha.b)}enquadra();sujo=true;avisa()},e=>{if(pedida===f)pedida="";throw e})};
  function medir(){
    W=tela.clientWidth||palco.clientWidth;H=tela.clientHeight||palco.clientHeight;const n=W/H<1.15?"cel":"pc";
    const d=dpr(),w=Math.round(W*d),h=Math.round(H*d);if(tela.width!==w||tela.height!==h){tela.width=w;tela.height=h;sujo=true}
    if(C)enquadra();return usa(n);
  }
  function enquadra(){
    /* cobre a tela; em telas largas corta pouco da altura e estende as paredes */
    const r=W/H,base=C.w/C.h;let vh=C.h,vw=vh*r;if(nome==="cel"){if(vw>C.w){vw=C.w;vh=vw/r}}else if(r>base){vh=C.h*Math.max(.77,base/r);vw=vh*r}
    const z=(nome==="cel"?(r<.7?1.08:1.05):1.015);vw/=z;vh/=z;vis=[vw,vh];
    /* em pe: teto livre para o titulo. deitada: comeca logo acima das lampadas */
    const cx=C.foco[0],cy=nome==="cel"?mix(1250,1180,suave((r-.62)/.14))-vh/2:vh/2+Math.min(90,C.h-vh);
    centro=[lim(cx,Math.min(vw/2,C.w/2),Math.max(C.w-vw/2,C.w/2)),lim(cy,vh/2,C.h-vh/2)];
  }
  const naTela=(x,y)=>[((x-centro[0])/vis[0]+.5)*W,((y-centro[1])/vis[1]+.5)*H];
  const acende=(t,h)=>{const d=t-h;if(d<=0)return 0;/* o filamento falha uma vez e firma */if(d<.07)return .55;if(d<.13)return .16;return mix(.4,1,suave((d-.13)/.5))};

  function liga(P,g,t){const u=P.u;gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,g.a);gl.uniform1i(u.uCena,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,g.b);if(u.uProf)gl.uniform1i(u.uProf,1);
    gl.uniform2f(u.uTam,C.w,C.h);gl.uniform2f(u.uCentro,centro[0],centro[1]);gl.uniform2f(u.uVis,vis[0],vis[1]);if(u.uSobra)gl.uniform1f(u.uSobra,Math.max(0,(vis[0]-C.w)/2+(vis[0]>C.w-16?8:0))/C.w);
    if(u.uOlhar)gl.uniform2f(u.uOlhar,0,0);if(u.uFoco)gl.uniform2f(u.uFoco,C.foco[0],C.foco[1]);if(u.uAvanco)gl.uniform1f(u.uAvanco,0);
    gl.uniform1f(u.uT,t);gl.uniform1f(u.uTudo,suave((est.luz-2.4)/(DURA-2.4)));gl.uniform1f(u.uDisparo,est.disparo);if(u.uEscala)gl.uniform1f(u.uEscala,nome==="pc"?1:1.55);
    gl.uniform4fv(u.uLuz,C.luz.flatMap(l=>l.slice(0,4)));gl.uniform2fv(u.uLuz2,C.luz.flatMap(l=>[l[4],acende(est.luz,l[5])]))}

  function pintar(dt,ms){
    if(!G)return false;sujo=false;relogio=(relogio+dt)%600;const t=relogio;
    firmou();est.disparo*=Math.exp(-dt*4.2);if(est.disparo<.03)est.disparo=0;
    enquadra();gl.viewport(0,0,tela.width,tela.height);gl.disable(gl.BLEND);
    liga(PC,G,t);let u=PC.u;gl.uniform2fv(u.uFeixe,C.feixe.flat());gl.uniform4fv(u.uBrilho,C.brilho.flat());gl.uniform2f(u.uAcesas,acende(est.luz,1.35),acende(est.luz,1.5));
    {const v=vagas[0];v.k=Math.min(1,v.k+dt/TROCA);if(v.k>=1)v.a=v.b;const B=T[v.b],A=T[v.a]&&T[v.a].t?T[v.a]:B,ok=B&&B.t;gl.uniform1f(u.uVisorLuz,ok?suave((est.luz-2.15)/.5):0);gl.uniform1i(u.uA,2);gl.uniform1i(u.uB,3);
      if(ok){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,A.t);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.uniform2f(u.uRa,A.r,fotos[A===B?v.b:v.a].y);gl.uniform2f(u.uRb,B.r,fotos[v.b].y);gl.uniform1f(u.uK,suave(v.k));gl.uniform2fv(u.uVisor,C.visor)}}
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.BLEND);liga(PF,G,t);u=PF.u;gl.uniform1i(u.uA,2);gl.uniform1i(u.uB,3);
    for(const i of vagas.keys()){const v=vagas[i],A=T[v.a],B=T[v.b],q=C.fotos[i];if(!B||!B.t)continue;const X=A&&A.t?A:B;
      const rev=suave((est.luz-2.15)/.9);if(rev<=0)continue;
      gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,X.t);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,B.t);
      gl.uniform2f(u.uRa,X.r,fotos[X===A?v.a:v.b].y);gl.uniform2f(u.uRb,B.r,fotos[v.b].y);gl.uniform1f(u.uK,suave(v.k));gl.uniform1f(u.uRevela,rev);
      const h=q[2],w=h*.8,passa=(m,x,y,cw,ch,folga)=>{gl.uniform1f(u.uModo,m);gl.uniform4f(u.uCaixa,x,y,cw,ch);gl.uniform1f(u.uFolga,folga);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
      passa(2,q[0],q[1]+1.5,w-2,h,.12);
      if(!i)passa(1,q[0],C.chao+h*.2,w*2.1,h*.62,0);
      passa(0,q[0],q[1],w,h,0);}
    return true;
  }
  /* retangulo da foto na tela, para o clique e para a ampliacao sair do lugar certo */
  const caixa=i=>{const q=C.fotos[i],[x,y]=naTela(q[0]-q[2]*.4,q[1]-q[2]/2),e=W/vis[0],b=tela.getBoundingClientRect();return{left:b.left+x,top:b.top+y,width:q[2]*.8*e,height:q[2]*e}};
  const pronto=(async()=>{await Promise.all([medir(),...inicio.map(i=>foto(i).p.catch(()=>{}))])})();
  return{est,pronto,medir:()=>medir().catch(()=>{}),pintar,DURA,set aoTrocarCena(f){avisa=f},
    /* ha algo para redesenhar? parado, a placa de video descansa */
    get mexendo(){return sujo||est.disparo>0||vagas.some(v=>v.k<1)},get vagas(){return vagas},get nome(){return nome},get atual(){return vagas[0].b},
    retangulo:f=>caixa(Math.max(0,vagas.findIndex(v=>v.b===f))),
    acha(x,y){for(let i=0;i<vagas.length;i++){const c=caixa(i);if(x>=c.left&&x<=c.left+c.width&&y>=c.top&&y<=c.top+c.height)return vagas[i].b}return-1},
    /* troca a foto de uma vaga; so comeca quando a imagem nova ja esta na memoria */
    async trocar(i,f,seco){const v=vagas[i];if(!v||v.b===f)return;const meu=v.pedido=(v.pedido||0)+1,x=foto(f);await x.p;if(vagas[i]!==v||v.pedido!==meu)return;v.a=v.b;v.b=f;v.k=seco?1:0;sujo=true;if(!i&&!seco)est.disparo=1},
    adianta:f=>{foto(((f%N)+N)%N).p.catch(()=>{})},
    /* aparelho lento desenha menos pontos; quando folga, volta a nitidez cheia */
    pixels(k){const c=lim(corte*k,.62,1);if(Math.abs(c-corte)<.01)return false;corte=c;medir().catch(()=>{});return true}};
}
