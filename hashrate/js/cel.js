/* O desenho em movimento. Cada robô é uma ilustração em camadas (tinta, linhas, brilho, viseira); aqui ela respira, acende e vira planta. */
const HEAD = `#version 300 es
precision highp float;precision highp int;
out vec4 o;uniform vec2 res,pt;uniform float px,time,beat;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float grain(vec2 p){return (h2(p*1.7+beat*3.1)-.5)*.016;}
`;
/* o céu é um só: a mesma pintura aparece na viseira e na tela inteira */
const SKY = `uniform sampler2D ceu;uniform vec4 land;uniform vec2 drift;
float dots(vec2 p,float cell,float f,float dense,float seed){
 vec2 g=floor(p/cell);float k=h2(g+seed);if(k>=dense)return 0.;
 vec2 q=vec2(h2(g+seed+17.),h2(g+seed+31.));float m=k/dense,r=mix(.38,1.15,m*m*m),R=max(r,f*.62),d=length(p-(g*cell+mix(vec2(2.),vec2(cell-2.),q)));
 float tw=.8+.2*sin(floor(time*8.)*.125*(.7+m*2.)+k*90.);
 return (1.-smoothstep(R-f*.5,R+f*.7,d))*pow(r/R,1.5)*mix(.34,1.,m*m)*tw;}
/* estrela de quatro pontas, desenhada */
float spark(vec2 p,float cell,float f,float dense,float seed){
 vec2 g=floor(p/cell);float k=h2(g+seed);if(k>=dense)return 0.;
 float m=k/dense,L=mix(4.,8.5,m*m)*(.86+.14*sin(floor(time*8.)*.125*(1.+m)+k*70.));vec2 q=vec2(h2(g+seed+17.),h2(g+seed+31.)),d=abs(p-(g*cell+mix(vec2(9.),vec2(cell-9.),q)));
 float a=sqrt(d.x/L)+sqrt(d.y/L);return smoothstep(1.+f*.16,1.-f*.16,a)+(1.-smoothstep(.7,.7+f,length(d)));}
vec3 sky(vec2 p,float f){
 vec2 w=p-drift;float k=pt.x/941.*1.04;vec2 im=vec2((w.x-pt.x*.5)/k+470.5,(w.y-pt.y*.02)/k);
 vec3 c=im.y<1330.?texture(ceu,vec2(im.x/941.,max(im.y,2.)/1672.)).rgb*1.12:vec3(0.);
 float band=dot(c,vec3(2.4));
 float s=dots(w,33.,f,.5,1.)+dots(w+11.,21.,f,.3,5.)*.75+dots(w,9.,f,min(.5,band*1.3),8.)*.55+spark(w+30.,118.,f,.46,3.);
 vec3 tint=mix(vec3(.84,.92,1.),vec3(1.,.95,.86),step(.62,h2(floor(w/33.)+3.)));
 vec2 e=vec2((p.x-land.x)/land.z+470.,1470.+(p.y-land.y)/land.z);float d=e.y-1470.-(e.x-470.)*(e.x-470.)/5329.;
 c+=tint*s*smoothstep(-22.,-60.,d);
 if(d>-62.)c=mix(c,texture(ceu,vec2(e.x/941.,min(e.y,1660.)/1672.)).rgb*smoothstep(1720.,1640.,e.y),smoothstep(-61.,-52.,d));
 return c;}
`;
const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const SPACE = HEAD + SKY + `void main(){vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/px;o=vec4(sky(p,1./px)+grain(gl_FragCoord.xy)*.5,1.);}`;

const ROBOT = HEAD + SKY + `
uniform int kind;uniform vec4 cam;uniform float s;uniform vec4 head,chest,neck,nod,face,reveal,lens,ring,ring2,bars,skyAt;uniform vec2 look,chip,mark,back;
uniform vec3 ground,soft,rule,hot,flare,shine,visor;uniform float dark,wake,boil,big,bare;
uniform sampler2D tinta,linha,mapa,brilho,forma,perto,risco,trilha;uniform vec4 core;
const vec2 SIZE=vec2(941.,1672.);
float fine(float d,float w,float f){return 1.-smoothstep(max(w,f*.5)-f*.5,max(w,f*.5)+f*.5,d);}
float box(vec2 p,vec2 b,float r){vec2 a=abs(p)-b+r;return length(max(a,0.))+min(max(a.x,a.y),0.)-r;}
float dash(float v,float on){return step(fract(v),on);}

/* da tela para o desenho parado: respira, inclina a cabeça e, dentro dela, a viseira desliza como quem vira o rosto */
vec2 pose(vec2 p){
 p.y+=chest.z*smoothstep(chest.x,chest.y,p.y);if(kind==0)p.x=chest.w+(p.x-chest.w)*(1.-chest.z*.0011*exp(-pow((p.y-1060.)/230.,2.)));
 float W=smoothstep(neck.y,neck.x,p.y),a=-nod.x*W,c=cos(a),n=sin(a);p=neck.zw+mat2(c,n,-n,c)*(p-neck.zw)-nod.yz*W;
 vec2 r=(p-face.xy)/face.z;float k=max(0.,1.-dot(r,r));return p-look*k*sqrt(k);}

vec3 backdrop(vec2 p,float f){
 vec3 c=ground;vec2 w=p+look*.6;w+=(vec2(noise(w*.013),noise(w*.013+50.))-.5)*3.;
 vec2 g=w-mark;float d=length(g),an=atan(g.y,g.x)/6.2832;
 c=mix(c,soft,1.-smoothstep(-f,f,d-lens.w));
 if(kind==0){
  vec2 a=abs(fract(g/47.+.5)-.5)*47.,b=abs(fract(g/235.+.5)-.5)*235.;
  c+=rule*(max(fine(a.x,.5,f),fine(a.y,.5,f))*.055+max(fine(b.x,.7,f),fine(b.y,.7,f))*.075);
  float l=fine(abs(d-292.),1.,f)*.62*dash(an+time*.008,.72)+fine(abs(d-312.),4.5,f)*.42*dash(an*90.-time*.25,.12)+fine(abs(d-lens.w),.9,f)*.4;
  l+=fine(abs(g.x),.8,f)*dash(w.y/34.,.62)*.36+fine(abs(g.y),.8,f)*dash(w.x/34.,.62)*.36;
  vec2 m=w-ring.xy;float e=length(m),am=atan(m.y,m.x)/6.2832;
  l+=fine(abs(e-206.),.9,f)*.42*dash(am-time*.012,.8)+fine(abs(e-222.),4.,f)*.34*dash(am*72.+time*.3,.14)+fine(abs(m.y),.8,f)*dash(w.x/34.,.62)*.3;
  c+=rule*l*.62;
 }else{
  float l=fine(abs(d-lens.w),.9,f)*.5+fine(abs(d-lens.w-46.),1.,f)*.5*dash(an*3.+time*.02,.8)+fine(abs(d-lens.w-66.),5.,f)*.34*dash(an*120.-time*.35,.1);
  c+=rule*l*.42;
 }
 return c;}

/* o chip e suas trilhas, vistos através da viseira */
vec3 circuit(vec2 c,vec2 b,float vd,float f,float warm){
 vec4 tr=texture(trilha,(c+vec2(250.,242.))/500.);float d=tr.r*tr.r*40.,g=tr.g*256.,id=tr.b,w=1.45*(.9+.2*noise(b*.06+beat));
 vec3 mint=mix(vec3(.20,.93,.62),vec3(.50,1.,.50),step(.5,fract(id*6.5)));
 float ln=fine(d,w,f),dir=step(.36,fract(id*13.)),u=fract(dir>.5?time*(.42+id*.22)+id*5.3-g/230.:time*(.42+id*.2)+id*3.7+g/230.),run=pow(u,7.)*(1.-smoothstep(.93,1.,u)),near=smoothstep(8.5,1.5,d);
 float far=.5+.5*smoothstep(2.,40.,vd);vec3 v=mint*(ln*(.62+.7*run)+exp(-d*.42)*.12*near+near*near*.42*run)*far+vec3(.95,1.,.86)*ln*run*far+mint*warm*(ln*1.1+near*near*.22);
 float bx=box(c,vec2(41.),9.),hole=1.-smoothstep(-f,f,bx-.5);v*=1.-hole;
 vec2 a=abs(c);float out_=max(a.x,a.y),side=min(a.x,a.y),pin=max(abs(mod(side,14.)-7.)-2.7,abs(out_-46.4)-3.4);
 v+=vec3(.55,1.,.78)*(1.-smoothstep(-f*.5,f*.5,pin))*step(side,41.)*.85;
 v+=vec3(.42,1.,.72)*(fine(abs(bx),1.7,f)+exp(-abs(bx)*.35)*.16);
 v+=vec3(.25,.75,.5)*fine(abs(box(c,vec2(32.),5.)),.7,f)*.8;
 v+=vec3(.55,1.,.78)*(1.-smoothstep(1.6,1.6+f,length(c-vec2(-34.5,-34.5))))*.9;
 float die=box(c,vec2(22.),3.);if(die<4.){vec2 z=(c+22.)/11.,i=floor(z),e=abs(fract(z)-.5);float tick=floor(time*7.),n=h2(i+floor(tick*.34+h2(i)*3.)*1.7),wave=.5+.5*sin(length(i-1.5)*2.1-time*3.4);
  float lit=mix(.46,1.,max(step(.45,n)*.8,wave*wave));v+=mix(vec3(.45,.95,.5),vec3(.95,1.,.80),lit)*lit*(1.-smoothstep(-f*.5,f*.5,die))*(1.-smoothstep(.43,.43+f/11.,max(e.x,e.y))*.86);}
 float r=length(c);v+=vec3(.55,1.,.62)*(exp(-max(die,0.)*.11)*.34+exp(-r*.018)*.10)*(.86+.14*sin(time*2.1));
 v+=vec3(.85,1.,.75)*exp(-abs(c.y)*.55)*exp(-abs(c.x)*.022)*.26*(.7+.3*sin(time*1.3));
 return v;}

void main(){
 vec2 sp=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/px,raw=cam.xy+(sp-cam.zw)/s;float f=1./(px*s);
 vec3 col=bare>.5?ground:backdrop(raw,f);
 vec2 p=pose(raw),b=p+(vec2(noise(p*.03+beat*7.31),noise(p*.03+90.-beat*5.17))-.5)*boil;
 vec2 uv=clamp(b/SIZE,.0006,.9994);vec3 m=texture(mapa,uv).rgb,g=texture(brilho,uv).rgb,ink=texture(tinta,uv,-.4).rgb;
 vec2 hu=(b-head.xy)/head.z;bool inHead=hu.x>0.&&hu.y>0.&&hu.x<1.&&hu.y<1.;
 if(inHead&&f<.95){vec2 e=min(hu,1.-hu);ink=mix(ink,texture(perto,hu).rgb,smoothstep(.0,.03,min(e.x,e.y))*smoothstep(.95,.7,f));}
 float cut=clamp(f*.55,.06,.5),sil=smoothstep(.5-cut,.5+cut,m.r),L=texture(linha,uv,-.4).r;
 if(inHead&&f<.95){vec2 e=min(hu,1.-hu);L=mix(L,texture(risco,hu).r,smoothstep(.0,.03,min(e.x,e.y))*smoothstep(.95,.7,f));}

 /* energia: corre pelos cabos, gira no motor e carrega a bateria. O contorno do que acende vem da própria tinta */
 g.r=kind==0?smoothstep(.235,.40,ink.r-max(ink.g,ink.b)):smoothstep(.18,.30,ink.g-max(ink.b,ink.r*.9));
 float ph=atan(m.b*2.-1.,m.g*2.-1.)/6.2832,run=pow(.5+.5*cos(6.2832*(ph-time*.5)),10.);
 vec2 r1=(b-ring.xy)*vec2(ring.w,1.),r2=(b-ring2.xy)*vec2(ring2.w,1.);
 if(length(r1)<ring.z)run=pow(.5+.5*cos(atan(r1.y,r1.x)-time*2.6),4.);
 if(length(r2)<ring2.z)run=pow(.5+.5*cos(3.1416-atan(r2.y,r2.x)-time*2.6),4.);
 float lit=1.;vec2 bq=(b-bars.xy-vec2(25.,bars.z*2.))/vec2(66.,bars.z*2.+46.);if(max(abs(bq.x),abs(bq.y))<1.){float n=clamp(floor((b.y-bars.y-(b.x-bars.x)*bars.w)/bars.z),0.,3.),cyc=mod(time,9.);lit=smoothstep(3.-n,3.3-n,cyc*2.1-.4);run=lit*exp(-max(0.,cyc-(3.6-n)/2.1)*2.6)*.7;}
 vec3 painted=mix(ink,ground*.6+rule*.15,g.r*(1.-lit)*.9);
 float aura=smoothstep(.02,.5,g.g);painted+=hot*(g.g*(.07+.55*run*aura)+g.b*(.05+.10*run*aura))*mix(1.,.2,1.-lit);
 painted=mix(painted,flare,g.r*run*.85);

 /* planta: o mesmo desenho só em linhas */
 vec3 plan=mix(col,ground*.62,sil*.66)+rule*L*1.02;plan=mix(plan,hot,g.r*lit*.95)+hot*(g.g*(.10+.5*run)+g.b*.12);
 float n=(noise(b*.011)-.5)*96.+(noise(b*.06)-.5)*20.,y=b.y+n,e=max(2.*f,1.4);
 float on=smoothstep(reveal.x-e,reveal.x+e,y),paint=smoothstep(reveal.y-e,reveal.y+e,y),flat_=b.y+(noise(b*.05)-.5)*5.;
 float in1=smoothstep(reveal.z-e,reveal.z+e,flat_)*(1.-smoothstep(reveal.z+reveal.w-e,reveal.z+reveal.w+e,flat_));paint*=1.-in1;
 float hd=length(raw-lens.xy)+(noise(raw*.03+beat)-.5)*5.;if(lens.z>1.)paint*=smoothstep(lens.z-e,lens.z+e,hd);
 vec3 body=mix(plan,mix(col,painted,bare>.5?1.:sil),paint);col=mix(col,body,on);float solid=sil*on;
 float seam=exp(-abs(flat_-reveal.z)*.35)+exp(-abs(flat_-reveal.z-reveal.w)*.35)*.5;if(reveal.w>1.)col+=mix(rule,hot,.25)*seam*(.10+.62*sil);
 col+=rule*exp(-abs(y-reveal.y)*.14)*sil*.4*step(-200.,reveal.y)*step(reveal.y,1700.)*on;
 if(lens.z>1.)col+=rule*fine(abs(hd-lens.z),1.2,f)*.75*sil*on;

 /* viseira: preta, inteira, sempre por cima */
 if(inHead){
  vec2 fm=texture(forma,hu).rg;float vd=(fm.r-.5)*80.,vis=smoothstep(-.6*f-.25,.6*f+.25,vd)*on;
  if(vis>0.){
   vec3 v=mix(visor,vec3(.004,.005,.006),dark);
   vec2 gr=vec2(texture(forma,hu+vec2(.006,0)).r-texture(forma,hu-vec2(.006,0)).r,texture(forma,hu+vec2(0,.006)).r-texture(forma,hu-vec2(0,.006)).r);vec2 nn=gr/max(length(gr),1e-4);
   float turn=dot(nn,normalize(back)),thick=5.*smoothstep(.62,.99,turn),cres=smoothstep(thick*.5+f*.5,thick*.5-f*.5,abs(vd-8.))*smoothstep(.70,.86,turn);
   v=mix(v,soft*1.7+.02,cres*.9*(1.-dark));
   if(wake>0.){vec2 c=kind==1?(b-chip+look*.5)/big:(sp-core.xy)/core.z;v+=circuit(c,b/big,kind==1?vd/big+4.:60.,kind==1?f/big:1./(px*core.z),lens.z>1.?exp(-dot(raw-lens.xy,raw-lens.xy)/(4200.*big)):0.)*wake*smoothstep(0.,5.,vd);}
   if(skyAt.w>0.){vec2 w=skyAt.xy+(sp-skyAt.xy)/skyAt.z;v=mix(v,sky(w,1./(px*skyAt.z)),skyAt.w);}
   float sweep=mod(time,8.5)*520.-420.,sl=(b.x-face.x)+(b.y-face.y)*.55-sweep;float gl=(step(abs(sl),26.)+step(abs(sl-52.),7.))*(1.-dark);v+=shine*gl*.13;
   float gd=(texture(forma,(b-look*.45-vec2(0.,nod.w)-head.xy)/head.z).g-.5)*80.;v=mix(v,shine,smoothstep(-.6*f,.6*f,gd)*(1.-dark*.94));
   col=mix(col,v,vis);solid=max(solid,vis);
  }
 }
 o=vec4(col+grain(gl_FragCoord.xy),bare>.5?solid:1.);}`;

const NAMES = ['tinta', 'linha', 'mapa', 'brilho', 'forma', 'perto', 'risco'];
export function cel(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const build = frag => {
    const pr = gl.createProgram();
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const sh = gl.createShader(kind); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)); gl.attachShader(pr, sh); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    const at = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(pr, i); at[u.name] = { at: gl.getUniformLocation(pr, u.name), type: u.type }; }
    return { pr, at };
  };
  const robot = build(ROBOT), space = build(SPACE), tex = {};
  gl.bindVertexArray(gl.createVertexArray());
  const send = (p, vals) => {
    let unit = 0;
    for (const [k, u] of Object.entries(p.at)) {
      const v = vals[k]; if (v === undefined) throw Error('falta ' + k);
      if (u.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.at, unit++); }
      else if (u.type === gl.INT) gl.uniform1i(u.at, v);
      else if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
      else gl.uniform4fv(u.at, v);
    }
  };
  const open = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(Error('não abriu ' + src)); i.src = src; });
  const upload = (name, i) => {
    /* os desenhos só de linhas têm um canal: um quarto da memória */
    const t = gl.createTexture(), gray = /linha|risco/.test(name), mip = !/forma|trilha/.test(name); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gray ? gl.R8 : gl.RGBA8, gray ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, i);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    tex[name] = t;
  };
  const load = async name => {
    const src = new URL(`../arte/${name}.webp`, import.meta.url).href;
    try { upload(name, await open(src)); } catch { const u = URL.createObjectURL(await (await fetch(src)).blob()); try { upload(name, await open(u)); } finally { URL.revokeObjectURL(u); } }
  };
  /* Em Robôs, de perfil, bastam cinco camadas. O resto (cabeça de perto, trilhas, céu, o robô de frente) chega depois, e até lá cada uma é um pixel vazio. */
  const blank = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
  for (const n of [...NAMES.flatMap(n => [n + '-a', n + '-b']), 'trilha', 'ceu']) tex[n] = blank();
  const first = ['tinta-a', 'linha-a', 'mapa-a', 'brilho-a', 'forma-a'];
  const rest = [...NAMES.flatMap(n => [n + '-a', n + '-b']).filter(n => !first.includes(n)), 'trilha', 'ceu'];
  const ready = Promise.all(first.map(load));
  /** `full` resolve quando tudo chegou: só então dá para passar de Robôs para AGI e Espaço. */
  const full = ready.then(() => Promise.all(rest.map(load))).then(() => { engine.whole = true; });
  const engine = {
    canvas, ready, full, whole: false, get ok() { return !gl.isContextLost(); },
    draw(v) {
      const [W, H] = v.res; if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); const p = v.open ? space : robot, k = v.kind ? '-b' : '-a'; gl.useProgram(p.pr);
      send(p, { ...v, ceu: tex.ceu, trilha: tex.trilha, ...Object.fromEntries(NAMES.map(n => [n, tex[n + k]])) });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
  return engine;
}
