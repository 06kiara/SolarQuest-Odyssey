/* Solar3D — pequeño motor WebGL incluido en SolarQuest Odyssey.
   No descarga bibliotecas, no utiliza módulos ni necesita un servidor HTTP.
   Implementa únicamente las primitivas matemáticas/gráficas usadas en este juego. */
(function(global){'use strict';
const PI=Math.PI;
class Vector3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
  setScalar(x){return this.set(x,x,x)}
  copy(v){return this.set(v.x,v.y,v.z)}
  clone(){return new Vector3(this.x,this.y,this.z)}
  add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z)}
  sub(v){return this.set(this.x-v.x,this.y-v.y,this.z-v.z)}
  subVectors(a,b){return this.set(a.x-b.x,a.y-b.y,a.z-b.z)}
  addScaledVector(v,s){return this.set(this.x+v.x*s,this.y+v.y*s,this.z+v.z*s)}
  multiplyScalar(s){return this.set(this.x*s,this.y*s,this.z*s)}
  dot(v){return this.x*v.x+this.y*v.y+this.z*v.z}
  cross(v){const x=this.y*v.z-this.z*v.y,y=this.z*v.x-this.x*v.z,z=this.x*v.y-this.y*v.x;return this.set(x,y,z)}
  lengthSq(){return this.dot(this)}
  length(){return Math.sqrt(this.lengthSq())}
  normalize(){return this.multiplyScalar(1/(this.length()||1))}
  distanceToSquared(v){return (this.x-v.x)**2+(this.y-v.y)**2+(this.z-v.z)**2}
  distanceTo(v){return Math.sqrt(this.distanceToSquared(v))}
  lerp(v,t){return this.set(this.x+(v.x-this.x)*t,this.y+(v.y-this.y)*t,this.z+(v.z-this.z)*t)}
  applyQuaternion(q){const x=this.x,y=this.y,z=this.z,{x:qx,y:qy,z:qz,w:qw}=q;
    const ix=qw*x+qy*z-qz*y,iy=qw*y+qz*x-qx*z,iz=qw*z+qx*y-qy*x,iw=-qx*x-qy*y-qz*z;
    return this.set(ix*qw+iw*-qx+iy*-qz-iz*-qy,iy*qw+iw*-qy+iz*-qx-ix*-qz,iz*qw+iw*-qz+ix*-qy-iy*-qx)}
  project(camera){const local=this.sub(camera.position).applyQuaternion(camera.quaternion.clone().conjugate());
    const z=-local.z, f=1/Math.tan(camera.fov*PI/360),aspect=camera.aspect||1;
    if(z<=.01)return this.set(local.x>=0?2:-2,local.y>=0?2:-2,2);
    return this.set(local.x*f/(z*aspect),local.y*f/z,(z-camera.near)/(camera.far-camera.near)*2-1)}
}
class Quaternion {
  constructor(x=0,y=0,z=0,w=1){this.set(x,y,z,w)}
  set(x,y,z,w){this.x=x;this.y=y;this.z=z;this.w=w;return this}
  copy(q){return this.set(q.x,q.y,q.z,q.w)}
  clone(){return new Quaternion(this.x,this.y,this.z,this.w)}
  normalize(){const inv=1/(Math.hypot(this.x,this.y,this.z,this.w)||1);return this.set(this.x*inv,this.y*inv,this.z*inv,this.w*inv)}
  conjugate(){this.x*=-1;this.y*=-1;this.z*=-1;return this}
  setFromAxisAngle(v,a){const s=Math.sin(a/2);return this.set(v.x*s,v.y*s,v.z*s,Math.cos(a/2))}
  setFromEuler(e){const x=e.x/2,y=e.y/2,z=e.z/2,c1=Math.cos(x),s1=Math.sin(x),c2=Math.cos(y),s2=Math.sin(y),c3=Math.cos(z),s3=Math.sin(z);
    return this.set(s1*c2*c3+c1*s2*s3,c1*s2*c3-s1*c2*s3,c1*c2*s3+s1*s2*c3,c1*c2*c3-s1*s2*s3)}
  multiply(q){const a=this;const x=a.x,y=a.y,z=a.z,w=a.w;
    return this.set(x*q.w+w*q.x+y*q.z-z*q.y,y*q.w+w*q.y+z*q.x-x*q.z,z*q.w+w*q.z+x*q.y-y*q.x,w*q.w-x*q.x-y*q.y-z*q.z)}
  setFromRotationMatrix(m){const e=m.elements||m.el, m11=e[0],m12=e[4],m13=e[8],m21=e[1],m22=e[5],m23=e[9],m31=e[2],m32=e[6],m33=e[10];
    const tr=m11+m22+m33;let s;
    if(tr>0){s=.5/Math.sqrt(tr+1);this.w=.25/s;this.x=(m32-m23)*s;this.y=(m13-m31)*s;this.z=(m21-m12)*s;}
    else if(m11>m22&&m11>m33){s=2*Math.sqrt(1+m11-m22-m33);this.w=(m32-m23)/s;this.x=.25*s;this.y=(m12+m21)/s;this.z=(m13+m31)/s;}
    else if(m22>m33){s=2*Math.sqrt(1+m22-m11-m33);this.w=(m13-m31)/s;this.x=(m12+m21)/s;this.y=.25*s;this.z=(m23+m32)/s;}
    else{s=2*Math.sqrt(1+m33-m11-m22);this.w=(m21-m12)/s;this.x=(m13+m31)/s;this.y=(m23+m32)/s;this.z=.25*s;}
    return this.normalize()}
  slerp(b,t){t=Math.min(1,Math.max(0,t));let bx=b.x,by=b.y,bz=b.z,bw=b.w;
    let dot=this.x*bx+this.y*by+this.z*bz+this.w*bw;
    if(dot<0){dot=-dot;bx=-bx;by=-by;bz=-bz;bw=-bw;}
    if(dot>.9995){return this.set(this.x+t*(bx-this.x),this.y+t*(by-this.y),this.z+t*(bz-this.z),this.w+t*(bw-this.w)).normalize()}
    const theta=Math.acos(Math.min(1,dot)),sin=Math.sin(theta),a=Math.sin((1-t)*theta)/sin,c=Math.sin(t*theta)/sin;
    return this.set(this.x*a+bx*c,this.y*a+by*c,this.z*a+bz*c,this.w*a+bw*c)}
}
class Matrix4 {
  constructor(){this.elements=identity()}
  lookAt(eye,target,up){const z=new Vector3().subVectors(eye,target);
    if(z.lengthSq()<1e-15)z.z=1;z.normalize();const x=up.clone().cross(z);
    if(x.lengthSq()<1e-15){z.x+=.0001;z.normalize();x.copy(up).cross(z)}x.normalize();const y=z.clone().cross(x).normalize();
    this.elements=[x.x,x.y,x.z,0,y.x,y.y,y.z,0,z.x,z.y,z.z,0,0,0,0,1];return this}
}
function identity(){return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}
function mul(a,b){const o=new Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function compose(position,q,scale){const {x,y,z,w}=q,x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
  return [(1-(yy+zz))*scale.x,(xy+wz)*scale.x,(xz-wy)*scale.x,0,(xy-wz)*scale.y,(1-(xx+zz))*scale.y,(yz+wx)*scale.y,0,(xz+wy)*scale.z,(yz-wx)*scale.z,(1-(xx+yy))*scale.z,0,position.x,position.y,position.z,1]}
function cameraView(c){const q=c.quaternion.clone().conjugate(),m=compose(new Vector3(),q,new Vector3(1,1,1));
  m[12]=-(m[0]*c.position.x+m[4]*c.position.y+m[8]*c.position.z);
  m[13]=-(m[1]*c.position.x+m[5]*c.position.y+m[9]*c.position.z);
  m[14]=-(m[2]*c.position.x+m[6]*c.position.y+m[10]*c.position.z);return m}
class Rotation{
  constructor(){this.x=0;this.y=0;this.z=0}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
}
class Object3D{
  constructor(){this.position=new Vector3();this.quaternion=new Quaternion();this.rotation=new Rotation();this.scale=new Vector3(1,1,1);this.children=[];this.parent=null;this.visible=true;this.name='';this.geometry=null;this.material=null}
  add(...items){for(const item of items){if(item.parent){const i=item.parent.children.indexOf(item);if(i>=0)item.parent.children.splice(i,1)}this.children.push(item);item.parent=this;}return this}
}
class Scene extends Object3D {constructor(){super();this.background=new Color(0x000000)}}
class Group extends Object3D{}
class PerspectiveCamera extends Object3D {constructor(fov=68,aspect=1,near=.1,far=350000){super();Object.assign(this,{fov,aspect,near,far})}updateProjectionMatrix(){}}
class Mesh extends Object3D {constructor(geo,mat){super();this.geometry=geo;this.material=mat}}
class Line extends Mesh{}
class LineSegments extends Mesh{}
class Points extends Mesh{}
class Sprite extends Mesh {constructor(mat){super(new BoxGeometry(1,1,0),mat);this.isSprite=true}}
class Geometry {
  constructor(type){this.type=type;this.attributes={};this.points=null;this.vertices=null;this.indices=null;this._cache=null}
  setFromPoints(points){this.points=points;this.vertices=new Float32Array(points.flatMap(p=>[p.x,p.y,p.z]));return this}
  setAttribute(name,attribute){this.attributes[name]=attribute;this._cache=null;return this}
}
class BufferGeometry extends Geometry{constructor(){super('BufferGeometry')}}
class BufferAttribute{constructor(array,itemSize){this.array=array;this.itemSize=itemSize;this.count=array.length/itemSize}getX(i){return this.array[i*this.itemSize]}getY(i){return this.array[i*this.itemSize+1]}setXY(i,x,y){this.array[i*this.itemSize]=x;this.array[i*this.itemSize+1]=y}}
function makeSolid(type,verts,uv,norms,inds){const g=new Geometry(type);g.vertices=new Float32Array(verts);g.normals=new Float32Array(norms);g.texcoords=new Float32Array(uv);g.indices=new Uint16Array(inds);g.attributes.position=new BufferAttribute(g.vertices,3);g.attributes.uv=new BufferAttribute(g.texcoords,2);return g}
class SphereGeometry extends Geometry{
 constructor(radius=1,w=32,h=24){super('SphereGeometry');w=Math.max(6,Math.min(96,w));h=Math.max(4,Math.min(64,h));const v=[],n=[],uv=[],ix=[];
  for(let iy=0;iy<=h;iy++){const phi=PI*iy/h;for(let j=0;j<=w;j++){const th=2*PI*j/w;const x=-Math.cos(th)*Math.sin(phi),y=Math.cos(phi),z=Math.sin(th)*Math.sin(phi);v.push(x*radius,y*radius,z*radius);n.push(x,y,z);uv.push(j/w,1-iy/h)}}
  for(let iy=0;iy<h;iy++)for(let j=0;j<w;j++){const a=iy*(w+1)+j,b=a+w+1;ix.push(a,b,a+1,b,b+1,a+1)}
  Object.assign(this,makeSolid('SphereGeometry',v,uv,n,ix))}
}
class BoxGeometry extends Geometry{
 constructor(w=1,h=1,d=1){super('BoxGeometry');const v=[],uv=[],n=[],ix=[];
  const verts=[
   [[w/2,-h/2,d/2],[w/2,h/2,d/2],[w/2,h/2,-d/2],[w/2,-h/2,-d/2],[1,0,0]],
   [[-w/2,-h/2,-d/2],[-w/2,h/2,-d/2],[-w/2,h/2,d/2],[-w/2,-h/2,d/2],[-1,0,0]],
   [[-w/2,h/2,d/2],[-w/2,h/2,-d/2],[w/2,h/2,-d/2],[w/2,h/2,d/2],[0,1,0]],
   [[-w/2,-h/2,-d/2],[-w/2,-h/2,d/2],[w/2,-h/2,d/2],[w/2,-h/2,-d/2],[0,-1,0]],
   [[-w/2,-h/2,d/2],[-w/2,h/2,d/2],[w/2,h/2,d/2],[w/2,-h/2,d/2],[0,0,1]],
   [[w/2,-h/2,-d/2],[w/2,h/2,-d/2],[-w/2,h/2,-d/2],[-w/2,-h/2,-d/2],[0,0,-1]]];
  for(let k=0;k<verts.length;k++){let face=verts[k];for(let j=0;j<4;j++){v.push(...face[j]);n.push(...face[4]);uv.push(j===0||j===3?0:1,j<2?0:1)}const b=k*4;ix.push(b,b+1,b+2,b,b+2,b+3)}
  Object.assign(this,makeSolid('BoxGeometry',v,uv,n,ix))}
}
class CylinderGeometry extends Geometry{
 constructor(rTop=1,rBottom=1,height=1,segments=16){super('CylinderGeometry');segments=Math.max(6,segments);const v=[],uv=[],n=[],ix=[],half=height/2;
  for(let k=0;k<=segments;k++){let t=k/segments*2*PI,x=Math.cos(t),z=Math.sin(t);v.push(rTop*x,half,rTop*z,rBottom*x,-half,rBottom*z);n.push(x,0,z,x,0,z);uv.push(k/segments,1,k/segments,0)}
  for(let k=0;k<segments;k++){let a=k*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}
  for(let side=0;side<2;side++){let r=side?rBottom:rTop,y=side?-half:half,dir=side?-1:1,b=v.length/3;
    v.push(0,y,0);n.push(0,dir,0);uv.push(.5,.5);
    for(let k=0;k<=segments;k++){let t=k/segments*2*PI,x=Math.cos(t),z=Math.sin(t);v.push(x*r,y,z*r);n.push(0,dir,0);uv.push(.5+.5*x,.5+.5*z)}
    for(let k=0;k<segments;k++){if(side)ix.push(b,b+k+1,b+k+2);else ix.push(b,b+k+2,b+k+1)}}
  Object.assign(this,makeSolid('CylinderGeometry',v,uv,n,ix))}
}
class ConeGeometry extends CylinderGeometry{constructor(radius=1,height=1,segments=12){super(0,radius,height,segments);this.type='ConeGeometry'}}
class RingGeometry extends Geometry {
 constructor(inner=1,outer=2,segments=64){super('RingGeometry');const v=[],uv=[],n=[],ix=[];
  for(let k=0;k<=segments;k++){const t=k/segments*2*PI,x=Math.cos(t),y=Math.sin(t);v.push(inner*x,inner*y,0,outer*x,outer*y,0);uv.push(0,.5,1,.5);n.push(0,0,1,0,0,1)}
  for(let k=0;k<segments;k++){const a=k*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}
  Object.assign(this,makeSolid('RingGeometry',v,uv,n,ix))}
}
class Color {constructor(value=0xffffff){this.setHex(value)}setHex(value){const v=typeof value==='string'?parseInt(value.replace('#',''),16):value;this.r=((v>>16)&255)/255;this.g=((v>>8)&255)/255;this.b=(v&255)/255;return this}}
class Material {constructor(options={}){Object.assign(this,options);this.color=new Color(options.color===undefined?0xffffff:options.color);this.map=options.map||null;this.transparent=!!options.transparent;this.opacity=options.opacity===undefined?1:options.opacity;this.depthWrite=options.depthWrite!==false;this.needsUpdate=false}}
class MeshStandardMaterial extends Material{} class MeshBasicMaterial extends Material{} class LineBasicMaterial extends Material{} class SpriteMaterial extends Material{} class PointsMaterial extends Material{}
class Texture {constructor(image=null){this.image=image;this.needsUpdate=!!image;this.colorSpace='srgb';this.anisotropy=1}}
class CanvasTexture extends Texture{}
class TextureLoader{
 load(url,onLoad,onProgress,onError){const texture=new Texture();const img=new Image();
   img.onload=()=>{texture.image=img;texture.needsUpdate=true;if(onLoad)onLoad(texture)};
   img.onerror=()=>{if(onError)onError(new Error('No se pudo cargar '+url))};
   img.src=global.SOLARQUEST_TEXTURES?.[url] || url;return texture}
}
class AmbientLight extends Object3D{} class PointLight extends Object3D{}
class Clock {constructor(){this.prev=performance.now()}getDelta(){const n=performance.now(),d=(n-this.prev)/1000;this.prev=n;return Math.min(.12,Math.max(0,d))}}
const MathUtils={degToRad:degree=>degree*PI/180,clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
const SHADER_VERTEX=`
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute vec3 aColor;
uniform mat4 uProjection;
uniform mat4 uView;
uniform mat4 uModel;
uniform float uPointSize;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vColor;
void main(){vec4 world=uModel*vec4(aPos,1.0);vWorld=world.xyz;vNormal=normalize(mat3(uModel)*aNormal);vUv=aUv;vColor=aColor;gl_Position=uProjection*uView*world;gl_PointSize=uPointSize;}`;
const SHADER_FRAGMENT=`
precision mediump float;
uniform vec4 uColor;
uniform vec3 uSunPosition;
uniform float uUseTexture;
uniform float uBasic;
uniform float uUseVertexColor;
uniform sampler2D uSampler;
uniform float uPoint;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vColor;
void main(){if(uPoint>.5 && length(gl_PointCoord-vec2(.5))>.48)discard;
 vec4 color=uColor;if(uUseVertexColor>.5)color.rgb*=vColor;
 if(uUseTexture>.5)color*=texture2D(uSampler,vUv);
 if(color.a<.025)discard;
 if(uBasic<.5){vec3 dir=normalize(uSunPosition-vWorld);float light=max(dot(normalize(vNormal),dir),0.0);color.rgb*=(.38+light*.82);}
 gl_FragColor=color;}`;
function compile(gl,type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Shader WebGL: '+gl.getShaderInfoLog(sh));return sh}
class WebGLRenderer{
 constructor(options={}){
  this.domElement=document.createElement('canvas');this.domElement.className='solar3d-canvas';
  const gl=this.gl=this.domElement.getContext('webgl',{antialias:!!options.antialias,alpha:false,premultipliedAlpha:false,powerPreference:'high-performance'})||this.domElement.getContext('experimental-webgl');
  if(!gl)throw Error('Este navegador no permite WebGL. Activa la aceleración por hardware de Chrome.');
  const program=this.program=gl.createProgram();gl.attachShader(program,compile(gl,gl.VERTEX_SHADER,SHADER_VERTEX));gl.attachShader(program,compile(gl,gl.FRAGMENT_SHADER,SHADER_FRAGMENT));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Enlace shader: '+gl.getProgramInfoLog(program));
  gl.useProgram(program);const names=['aPos','aNormal','aUv','aColor'];this.loc={};for(const n of names)this.loc[n]=gl.getAttribLocation(program,n);
  for(const n of ['uProjection','uView','uModel','uColor','uSunPosition','uUseTexture','uBasic','uUseVertexColor','uPointSize','uSampler','uPoint'])this.loc[n]=gl.getUniformLocation(program,n);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);
  this.width=640;this.height=480;this.pixelRatio=1;this.info={render:{calls:0},memory:{textures:0,geometries:0}};
  this.empty=gl.createBuffer();this.cache=new WeakMap();this.texCache=new WeakMap();this.setSize(innerWidth,innerHeight);
 }
 setPixelRatio(r){this.pixelRatio=Math.min(1.5,Math.max(.5,r));this.setSize(this.width,this.height)}
 setSize(w,h){this.width=Math.max(1,w);this.height=Math.max(1,h);const c=this.domElement;c.width=Math.round(this.width*this.pixelRatio);c.height=Math.round(this.height*this.pixelRatio);c.style.width=this.width+'px';c.style.height=this.height+'px'}
 getGeometry(geometry){let c=this.cache.get(geometry);if(c)return c;const gl=this.gl;
  const data=geometry.vertices||geometry.attributes.position?.array||new Float32Array();
  const make=(src,target=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,src,gl.STATIC_DRAW);return b};
  const cnt=data.length/3;
  const normals=geometry.normals||new Float32Array(cnt*3).fill(0);
  const uvs=geometry.texcoords||geometry.attributes.uv?.array||new Float32Array(cnt*2);
  const colors=geometry.attributes.color?.array||new Float32Array(cnt*3).fill(1);
  c={pos:make(data),normal:make(normals),uv:make(uvs),color:make(colors),count:cnt,indices:geometry.indices?make(geometry.indices,gl.ELEMENT_ARRAY_BUFFER):null,num:geometry.indices?.length||cnt};
  this.cache.set(geometry,c);this.info.memory.geometries++;return c}
 getTexture(texture){const gl=this.gl;if(!texture||!texture.image)return null;
  let data=this.texCache.get(texture);if(data&&!texture.needsUpdate)return data;
  if(!data){data=gl.createTexture();this.texCache.set(texture,data);this.info.memory.textures++}
  gl.bindTexture(gl.TEXTURE_2D,data);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture.image)}catch(e){console.warn('Textura no disponible en GPU',e);return null}
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  texture.needsUpdate=false;return data}
 render(scene,camera){const gl=this.gl;gl.viewport(0,0,this.domElement.width,this.domElement.height);
  const bg=scene.background||new Color(0x020713);gl.clearColor(bg.r,bg.g,bg.b,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(this.program);gl.uniform3f(this.loc.uSunPosition,0,0,0);
  const proj=this.perspective(camera.fov,camera.aspect,camera.near,camera.far),view=cameraView(camera);
  gl.uniformMatrix4fv(this.loc.uProjection,false,new Float32Array(proj));gl.uniformMatrix4fv(this.loc.uView,false,new Float32Array(view));
  const opaque=[],trans=[];let num=0;
  const visit=(obj,parent=identity(),parentVisible=true)=>{
   if(!parentVisible||!obj.visible)return;
   const quat=obj.quaternion.clone().multiply(new Quaternion().setFromEuler(obj.rotation));
   const model=mul(parent,compose(obj.position,quat,obj.scale));
   if(obj.geometry&&obj.material){const item={obj,model};if(obj.material.transparent||obj instanceof Sprite)trans.push(item);else opaque.push(item)}
   for(const child of obj.children)visit(child,model,true)
  };
  visit(scene);
  const cameraPos=camera.position;
  trans.sort((a,b)=>{
   const dist=v=>(v.model[12]-cameraPos.x)**2+(v.model[13]-cameraPos.y)**2+(v.model[14]-cameraPos.z)**2;
   return dist(b)-dist(a)
  });
  for(const {obj,model} of [...opaque,...trans]){
   const geo=this.getGeometry(obj.geometry),mat=obj.material,col=mat.color||new Color(0xffffff);
   gl.uniformMatrix4fv(this.loc.uModel,false,new Float32Array(model));
   gl.uniform4f(this.loc.uColor,col.r,col.g,col.b,mat.opacity??1);
   gl.uniform1f(this.loc.uBasic,mat instanceof MeshBasicMaterial||mat instanceof PointsMaterial||mat instanceof SpriteMaterial||mat instanceof LineBasicMaterial?1:0);
   gl.uniform1f(this.loc.uUseVertexColor,mat.vertexColors?1:0);gl.uniform1f(this.loc.uPoint,obj instanceof Points?1:0);
   gl.uniform1f(this.loc.uPointSize,Math.min(7,Math.max(1,mat.size||2)));
   const texture=this.getTexture(mat.map);gl.uniform1f(this.loc.uUseTexture,texture?1:0);if(texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(this.loc.uSampler,0)}
   if(mat.depthWrite===false)gl.depthMask(false);else gl.depthMask(true);
   for(const [attr,buffer,size] of [['aPos',geo.pos,3],['aNormal',geo.normal,3],['aUv',geo.uv,2],['aColor',geo.color,3]]){
     const loc=this.loc[attr];if(loc<0)continue;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0)
   }
   const primitive=obj instanceof Points?gl.POINTS:obj instanceof Line||obj instanceof LineSegments?gl.LINES:gl.TRIANGLES;
   if(obj instanceof Line&&!(obj instanceof LineSegments)){
     gl.drawArrays(gl.LINE_STRIP,0,geo.count)
   }else if(geo.indices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,geo.indices);gl.drawElements(primitive,geo.num,gl.UNSIGNED_SHORT,0)}
   else gl.drawArrays(primitive,0,geo.count);
   num++;
  }
  gl.depthMask(true);this.info.render.calls=num;
 }
 perspective(fov,aspect,near,far){const f=1/Math.tan(fov*PI/360),nf=1/(near-far);
  return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]}
}
const THREE={Vector3,Quaternion,Matrix4,Scene,Group,PerspectiveCamera,Mesh,Line,LineSegments,Points,Sprite,
 SphereGeometry,BoxGeometry,CylinderGeometry,ConeGeometry,RingGeometry,BufferGeometry,BufferAttribute,
 MeshStandardMaterial,MeshBasicMaterial,LineBasicMaterial,SpriteMaterial,PointsMaterial,
 CanvasTexture,TextureLoader,Color,AmbientLight,PointLight,Clock,WebGLRenderer,MathUtils,
 SRGBColorSpace:'srgb',ACESFilmicToneMapping:4,AdditiveBlending:2,DoubleSide:2,REVISION:'Solar3D-local'};
global.THREE=THREE;
})(window);
