/* SolarQuest: Odyssey — edición de doble clic sin servidor.
   Código de juego procedente de los módulos originales, integrado en un script clásico. */
(function(){'use strict';const THREE=window.THREE;
if(!THREE){throw new Error('No se cargó el motor gráfico local Solar3D.');}
/* Los modelos GLB se conservan como recursos del proyecto. El renderizador actual usa el motor Solar3D local. */
/* === core/SceneManager.js === */


class SceneManager {
  constructor(element){
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0x020713);
    this.camera=new THREE.PerspectiveCamera(68,window.innerWidth/window.innerHeight,.08,350000);
    this.camera.position.set(0,50,90);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',logarithmicDepthBuffer:true});
    this.renderer.setSize(window.innerWidth,window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.28;
    element.appendChild(this.renderer.domElement);
    this.scene.add(new THREE.AmbientLight(0x8aa3cd,.36));
    const light=new THREE.PointLight(0xffe3b9,3.2,0,0);
    light.position.set(0,0,0);this.scene.add(light);
    this.createStars();
    this._resize=()=>this.onResize();window.addEventListener('resize',this._resize);
    this.onResize();
  }
  createStars(){
    const count=4500, positions=new Float32Array(count*3),colors=new Float32Array(count*3);
    const palette=[[1,1,1],[.65,.8,1],[1,.81,.64]];
    for(let i=0;i<count;i++){
      const phi=Math.random()*2*Math.PI,z=Math.random()*2-1,rxy=Math.sqrt(1-z*z),r=160000+Math.random()*23000;
      positions[i*3]=r*rxy*Math.cos(phi);positions[i*3+1]=r*z;positions[i*3+2]=r*rxy*Math.sin(phi);
      const color=palette[Math.floor(Math.random()*3)];colors.set(color,i*3);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const material=new THREE.PointsMaterial({size:1.65,sizeAttenuation:false,transparent:true,opacity:.9,vertexColors:true,depthWrite:false});
    this.stars=new THREE.Points(geometry,material);
    this.stars.frustumCulled=false;this.scene.add(this.stars);
  }
  onResize(){
    this.camera.aspect=window.innerWidth/window.innerHeight;this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth,window.innerHeight);
  }
  render(){
    this.stars.position.copy(this.camera.position);
    this.renderer.render(this.scene,this.camera);
  }
}


/* === entities/CelestialBody.js === */


/** Adaptación de los cuerpos celestes texturizados del proyecto EF_COMPUTACIONGRAFICA. */
class CelestialBody {
  constructor({name, radius, distance, orbitSpeed, rotationSpeed, axialTilt=0,
    textureUrl, color, phase=0, ring=null, textureLoader, sharedGeometry}) {
    // Los radios se amplían para que la nave represente una fracción pequeña
    // de los planetas. Las órbitas también se ampliaron un 55 %.
    radius*=7.75;
    this.isRocky=['Mercurio','Venus','Tierra','Marte'].includes(name);
    this.terrainSeed={Mercurio:1.21,Venus:2.61,Tierra:3.37,Marte:4.91}[name]||0;
    Object.assign(this,{name,radius,distance,orbitSpeed,rotationSpeed,color});
    this.angle=phase;
    this.ringOuterRadius=ring?radius*ring.outerRadius:0;
    this.orbitGroup=new THREE.Group();
    let planetGeometry=sharedGeometry;
    if(this.isRocky){
      // Relieve determinista, sin recursos extra: montañas y pequeñas mesetas.
      planetGeometry=new THREE.SphereGeometry(1,96,64);
      const verts=planetGeometry.attributes.position.array;
      for(let i=0;i<verts.length;i+=3){
        const normal=new THREE.Vector3(verts[i],verts[i+1],verts[i+2]).normalize();
        const h=this.getTerrainHeight(normal);
        const r=1+h/this.radius;
        verts[i]*=r;verts[i+1]*=r;verts[i+2]*=r;
      }
      // Solar3D no implementa computeVertexNormals() de Three.js.
      // Recalculamos normales aproximadas directamente sobre la geometría.
      const positions=planetGeometry.attributes.position.array;
      const normals=planetGeometry.normals;
      for(let i=0;i<positions.length;i+=3){
        const normal=new THREE.Vector3(positions[i],positions[i+1],positions[i+2]).normalize();
        normals[i]=normal.x;normals[i+1]=normal.y;normals[i+2]=normal.z;
      }
      }
    this.mesh=new THREE.Mesh(planetGeometry,
      new THREE.MeshStandardMaterial({color: textureUrl ? 0xffffff : color, roughness:.89, metalness:.01}));
    this.mesh.scale.setScalar(radius);
    this.mesh.name=name;
    this.mesh.rotation.z=THREE.MathUtils.degToRad(axialTilt);
    this.mesh.position.set(Math.cos(phase)*distance,0,Math.sin(phase)*distance);
    const texture=textureLoader.load(textureUrl, undefined, undefined,()=>{
      console.warn('No se pudo cargar textura', name,textureUrl);
      this.mesh.material.color.setHex(color);
    });
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    this.mesh.material.map=texture;
    this.mesh.material.needsUpdate=true;
    this.orbitGroup.add(this.mesh);
    if (ring) this.addRings(ring,textureLoader);
    this.orbitLine=this.makeOrbit(distance);
  }

  addRings(ring, loader){
    const inner=ring.innerRadius, outer=ring.outerRadius;
    const geo=new THREE.RingGeometry(inner,outer,128);
    // La textura del anillo del archivo original se consulta radialmente.
    const pos=geo.attributes.position, uv=geo.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      uv.setXY(i,THREE.MathUtils.clamp((Math.hypot(x,y)-inner)/(outer-inner),0,1),.5);
    }
    const map=loader.load(ring.textureUrl);
    map.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.MeshStandardMaterial({map, side:THREE.DoubleSide, transparent:true,
      alphaTest:.025, opacity:.92, depthWrite:false, roughness:.86});
    const mesh=new THREE.Mesh(geo,mat);
    mesh.rotation.x=-Math.PI/2;
    mesh.name='Anillos de Saturno';
    this.mesh.add(mesh);
  }

  makeOrbit(radius){
    const vertices=[];
    const segments=320;
    for(let i=0;i<=segments;i++){
      const a=i*2*Math.PI/segments;
      vertices.push(new THREE.Vector3(Math.cos(a)*radius,0,Math.sin(a)*radius));
    }
    const line=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(vertices),
      new THREE.LineBasicMaterial({color:0x315676,transparent:true,opacity:.25,depthWrite:false}));
    line.name=`Órbita de ${this.name}`;
    return line;
  }

  getPosition(out=new THREE.Vector3()){return out.copy(this.mesh.position);}
  getTerrainHeight(normal){
    if(!this.isRocky)return 0;
    const {x,y,z}=normal,t=this.terrainSeed;
    const low=Math.sin(16*x+13*y+t)*Math.cos(19*z-11*x-t);
    const ridges=Math.abs(Math.sin(38*x+17*z+t)*Math.cos(31*y-7*z));
    const detail=Math.sin(87*x+43*y+9*z)*Math.cos(49*z-23*y+t);
    return this.radius*(.003+.006*(.5+.5*low)+.004*ridges+.0015*detail);
  }
  getSurfaceRadius(localNormal){return this.radius+this.getTerrainHeight(localNormal);}
  getVisitRadius(){return this.ringOuterRadius?this.ringOuterRadius+125:this.radius+Math.max(155,this.radius*.6);}
  getNavigationRadius(){return this.ringOuterRadius?this.ringOuterRadius+90:this.radius+Math.max(95,this.radius*.42);}
  getCollisionRadius(){return this.radius+Math.max(4,this.radius*.02);}
  orientation(){return new THREE.Quaternion().setFromEuler(this.mesh.rotation);}
  surfaceNormalAt(worldPoint){
    return worldPoint.clone().sub(this.mesh.position).normalize().applyQuaternion(this.orientation().conjugate());
  }
  update(dt){
    this.angle=(this.angle+this.orbitSpeed*dt)%(Math.PI*2);
    this.mesh.position.set(Math.cos(this.angle)*this.distance,0,Math.sin(this.angle)*this.distance);
    this.mesh.rotation.y+=this.rotationSpeed*dt;
  }
}


/* === entities/SolarSystem.js === */



/* Se preservan las 10 texturas planetarias del ZIP original.
   Unidades deliberadamente de videojuego, NO kilómetros ni escala astronómica exacta. */
const PLANET_DATA = Object.freeze([
  {name:'Mercurio',radius:12,distance:3798,orbitSpeed:.0083,rotationSpeed:.18,axialTilt:.03,phase:.9,color:0x999087,textureUrl:'./assets/textures/mercury.jpg',info:'El planeta más cercano al Sol.'},
  {name:'Venus',radius:23,distance:6355,orbitSpeed:.0065,rotationSpeed:-.08,axialTilt:177.4,phase:2.1,color:0xcda976,textureUrl:'./assets/textures/venus.jpg',info:'Mundo rocoso con atmósfera muy densa.'},
  {name:'Tierra',radius:26,distance:9765,orbitSpeed:.0047,rotationSpeed:.29,axialTilt:23.4,phase:.2,color:0x318cd2,textureUrl:'./assets/textures/earth.jpg',info:'Nuestro planeta natal. Punto de partida.'},
  {name:'Marte',radius:18,distance:15655,orbitSpeed:.0039,rotationSpeed:.25,axialTilt:25.2,phase:.85,color:0xc26742,textureUrl:'./assets/textures/mars.jpg',info:'El planeta rojo. Primer destino interplanetario.'},
  {name:'Júpiter',radius:94,distance:28985,orbitSpeed:.0021,rotationSpeed:.52,axialTilt:3.1,phase:1.75,color:0xd8b88f,textureUrl:'./assets/textures/jupiter.jpg',info:'El gigante gaseoso de nuestro sistema.'},
  {name:'Saturno',radius:82,distance:44175,orbitSpeed:.00165,rotationSpeed:.41,axialTilt:26.7,phase:2.8,color:0xe5d3a4,textureUrl:'./assets/textures/saturn.jpg',ring:{innerRadius:1.35,outerRadius:2.55,textureUrl:'./assets/textures/saturn_ring.png'},info:'Famoso por sus enormes anillos de hielo.'},
  {name:'Urano',radius:52,distance:64325,orbitSpeed:.0010,rotationSpeed:-.34,axialTilt:97.8,phase:4.1,color:0x78d6e6,textureUrl:'./assets/textures/uranus.jpg',info:'Gigante helado con eje de rotación inclinado.'},
  {name:'Neptuno',radius:51,distance:88350,orbitSpeed:.00075,rotationSpeed:.31,axialTilt:28.3,phase:5.35,color:0x496ddf,textureUrl:'./assets/textures/neptune.jpg',info:'El planeta más lejano del sistema solar.'},
]);

/** Luna navegable con terreno craterizado, colisiones y aterrizaje propio. */
class LunarBody {
  constructor(scene,textureLoader){
    this.name='Luna';this.radius=49;this.isRocky=true;this.distance=9765;
    this.ringOuterRadius=0;this.color=0xc6c8cf;
    this.craters=[];
    for(let i=0;i<42;i++){
      const z=1-2*(i+.5)/42;
      const angle=i*2.399963229728653;
      const d=Math.sqrt(Math.max(0,1-z*z));
      this.craters.push({center:new THREE.Vector3(d*Math.cos(angle),z,d*Math.sin(angle)),
        radius:.095+(i%6)*.029,depth:.28+(i%5)*.13});
    }
    const geometry=new THREE.SphereGeometry(1,96,64);
    const verts=geometry.attributes.position.array;
    for(let i=0;i<verts.length;i+=3){
      const normal=new THREE.Vector3(verts[i],verts[i+1],verts[i+2]).normalize();
      const r=1+this.getTerrainHeight(normal)/this.radius;
      verts[i]*=r;verts[i+1]*=r;verts[i+2]*=r;
    }
    // Solar3D no implementa computeVertexNormals(); actualizamos las normales
    // para que el relieve lunar sea compatible con el motor integrado.
    const moonNormals=geometry.normals;
    for(let i=0;i<verts.length;i+=3){
      const normal=new THREE.Vector3(verts[i],verts[i+1],verts[i+2]).normalize();
      moonNormals[i]=normal.x;moonNormals[i+1]=normal.y;moonNormals[i+2]=normal.z;
    }
    
    // Reutilizar textura mineral del proyecto: funciona sin Internet ni activos nuevos.
    const texture=textureLoader.load('./assets/textures/mercury.jpg');
    texture.colorSpace=THREE.SRGBColorSpace;
    this.mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map:texture,color:0xc4c8d1,roughness:1,metalness:0}));
    this.mesh.scale.setScalar(this.radius);this.mesh.name='Luna';
    this.mesh.rotation.z=THREE.MathUtils.degToRad(6.7);
    scene.add(this.mesh);
  }
  getTerrainHeight(normal){
    const {x,y,z}=normal;
    let h=.35+.26*Math.sin(23*x+11*z)*Math.cos(18*y-9*x)+.14*Math.sin(75*z+17*y)*Math.cos(37*x-23*y);
    for(const c of this.craters){
      const ang=Math.acos(THREE.MathUtils.clamp(normal.dot(c.center),-1,1));
      if(ang>=c.radius)continue;
      const t=ang/c.radius;
      h+=t<.72?-c.depth*(1-t/.72)**2:.35*c.depth*Math.sin(Math.PI*(t-.72)/.28);
    }
    return h;
  }
  getSurfaceRadius(localNormal){return this.radius+this.getTerrainHeight(localNormal);}
  getPosition(out=new THREE.Vector3()){return out.copy(this.mesh.position);}
  getVisitRadius(){return this.radius+95;}
  getNavigationRadius(){return this.radius+76;}
  getCollisionRadius(){return this.radius+2.2;}
  orientation(){return new THREE.Quaternion().setFromEuler(this.mesh.rotation);}
  surfaceNormalAt(worldPoint){
    return worldPoint.clone().sub(this.mesh.position).normalize().applyQuaternion(this.orientation().conjugate());
  }
}

class SolarSystem {
  constructor(scene){
    this.scene=scene;
    this.textureLoader=new THREE.TextureLoader();
    this.sharedGeometry=new THREE.SphereGeometry(1,64,48);
    this.bodies=[];
    this.sunRadius=1320;
    const texture=this.textureLoader.load('./assets/textures/sun.jpg');
    texture.colorSpace=THREE.SRGBColorSpace;
    this.sunMesh=new THREE.Mesh(new THREE.SphereGeometry(this.sunRadius,64,48),new THREE.MeshBasicMaterial({map:texture,color:0xffffff}));
    this.sunMesh.name='Sol';
    scene.add(this.sunMesh);
    this.sunGlow=this.makeSunGlow();
    this.sunMesh.add(this.sunGlow);
    for(const data of PLANET_DATA){
      const body=new CelestialBody({...data,textureLoader:this.textureLoader,sharedGeometry:this.sharedGeometry});
      scene.add(body.orbitGroup,body.orbitLine);
      this.bodies.push(body);
    }
    this.moonOrbit=0;
    this.moonBody=new LunarBody(scene,this.textureLoader);
    this.moonMesh=this.moonBody.mesh; // compatibilidad con código existente
    this.moonOrbitLine=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(Array.from({length:129},(_,i)=>{
        const a=i*Math.PI*2/128;return new THREE.Vector3(395*Math.cos(a),24,395*Math.sin(a));
      })),new THREE.LineBasicMaterial({color:0xa9bed6,transparent:true,opacity:.28,depthWrite:false}));
    this.moonOrbitLine.name='Órbita lunar';scene.add(this.moonOrbitLine);
    this.update(0);
  }
  makeSunGlow(){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const ctx=canvas.getContext('2d');
    const g=ctx.createRadialGradient(128,128,22,128,128,128);
    g.addColorStop(0,'rgba(255,240,170,1)');g.addColorStop(.23,'rgba(255,191,78,.65)');g.addColorStop(.65,'rgba(255,100,28,.18)');g.addColorStop(1,'rgba(255,77,0,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
    const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false}));
    spr.scale.set(650,650,1);return spr;
  }
  getBody(name){return name==='Luna'?this.moonBody:(this.bodies.find(body=>body.name===name)||null);}
  getNavigableBodies(){return [...this.bodies,this.moonBody];}
  getNearest(position){
    let nearest=null, closest=Infinity;
    for(const body of this.getNavigableBodies()){const d=position.distanceTo(body.mesh.position)-body.radius;
      if(d<closest){closest=d;nearest=body;}}
    return {body:nearest,distance:Math.max(0,closest)};
  }
  setOrbitVisibility(visible){this.bodies.forEach(body=>body.orbitLine.visible=visible);this.moonOrbitLine.visible=visible;}
  update(dt){
    this.sunMesh.rotation.y+=.06*dt;
    for(const body of this.bodies)body.update(dt);
    this.moonOrbit=(this.moonOrbit+dt*.032)%(2*Math.PI);
    const earth=this.getBody('Tierra');
    this.moonMesh.position.copy(earth.mesh.position).add(new THREE.Vector3(Math.cos(this.moonOrbit)*395,24,Math.sin(this.moonOrbit)*395));
    this.moonMesh.rotation.y+=.12*dt;
    this.moonOrbitLine.position.copy(earth.mesh.position);
  }
}


/* === entities/Spaceship.js === */


/** Nave SQ-01 Odyssey mejorada, compatible con el motor local Solar3D. */
class Spaceship {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'SQ-01 Odyssey';
    this.model = new THREE.Group();
    this.group.add(this.model);

    // Mantiene la escala de ~2.5 unidades en el sistema solar.
    this.model.scale.setScalar(0.12);
    this.velocity = new THREE.Vector3();
    this.travelled = 0;
    this.thrust = 0.1;
    this.integrity = 100;

    this.engineLights = [];
    this.hullParts = [];

    const hull = new THREE.MeshStandardMaterial({
      color: 0x2a3b4e,
      metalness: 0.78,
      roughness: 0.28
    });
    const armor = new THREE.MeshStandardMaterial({
      color: 0x6f859b,
      metalness: 0.72,
      roughness: 0.32
    });
    const darkFrame = new THREE.MeshStandardMaterial({
      color: 0x152232,
      metalness: 0.65,
      roughness: 0.42
    });
    const accent = new THREE.MeshStandardMaterial({
      color: 0x1b6d96,
      metalness: 0.6,
      roughness: 0.3
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x39e8ff,
      emissive: 0x0b72a8,
      emissiveIntensity: 0.8,
      metalness: 0.75,
      roughness: 0.14
    });
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x5cf2ff });
    const thrusterCore = new THREE.MeshBasicMaterial({ color: 0x8ef8ff });
    const jet = new THREE.MeshBasicMaterial({
      color: 0x38c8ff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, isHull = false) => {
      const obj = new THREE.Mesh(geo, mat);
      obj.position.set(x, y, z);
      obj.rotation.set(rx, ry, rz);
      this.model.add(obj);
      if (isHull) this.hullParts.push(obj);
      return obj;
    };

    // 1. Fuselaje central, morro y cabina (el primer hijo sigue siendo el casco principal).
    add(new THREE.CylinderGeometry(1.15, 1.65, 9.6, 12), hull, 0, 0.05, 0.4, Math.PI / 2, 0, 0, true);
    add(new THREE.BoxGeometry(2.35, 1.35, 6.2), armor, 0, 0.2, 0.2, 0, 0, 0, true);
    add(new THREE.ConeGeometry(1.08, 5.6, 12), hull, 0, -0.05, -7.4, -Math.PI / 2, 0, 0, true);
    add(new THREE.BoxGeometry(1.45, 0.42, 3.6), darkFrame, 0, -0.55, -6.2);

    // Cabina acristalada con arco central.
    add(new THREE.SphereGeometry(1.12, 16, 12), glass, 0, 0.92, -2.55).scale.set(0.92, 0.54, 1.85);
    add(new THREE.BoxGeometry(0.16, 0.52, 2.7), darkFrame, 0, 1.16, -2.55, 0.16, 0, 0);

    // Quilla inferior y tomas de aire laterales.
    add(new THREE.BoxGeometry(2.9, 0.52, 7.4), darkFrame, 0, -0.82, 1.3);
    add(new THREE.BoxGeometry(0.75, 0.72, 3.8), accent, 0, -0.42, -3.5);

    // Líneas luminosas cian a lo largo del fuselaje.
    for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.12, 0.12, 6.8), cyanGlow, side * 1.24, 0.35, -0.6);
      add(new THREE.BoxGeometry(0.95, 0.1, 0.22), cyanGlow, side * 0.55, -0.35, -9.3);
    }

    // 2. Alas principales en flecha, alerones, góndolas de motor y cañones.
    for (const side of [-1, 1]) {
      const mainWing = add(
        new THREE.BoxGeometry(7.2, 0.22, 4.9),
        accent,
        side * 4.25,
        -0.12,
        2.15,
        0,
        -side * 0.28,
        side * 0.03,
        true
      );
      mainWing.scale.set(1, 1, 0.92);

      // Borde de ataque reforzado y franja cian en el ala.
      add(new THREE.BoxGeometry(6.8, 0.14, 0.65), armor, side * 4.15, -0.06, 0.15, 0, -side * 0.28, 0);
      add(new THREE.BoxGeometry(4.2, 0.08, 0.24), cyanGlow, side * 4.35, 0.01, 1.05, 0, -side * 0.28, 0);

      // Estabilizador vertical / winglet en la punta del ala.
      add(new THREE.BoxGeometry(0.32, 2.35, 3.3), darkFrame, side * 7.65, 0.85, 2.95, 0.12, 0, side * 0.14);
      add(new THREE.BoxGeometry(0.42, 0.16, 0.55), cyanGlow, side * 7.75, 1.98, 2.75);

      // Góndola trasera de propulsión doble.
      add(new THREE.CylinderGeometry(1.15, 1.32, 5.4, 14), armor, side * 2.15, 0.58, 3.85, Math.PI / 2, 0, 0, true);
      add(new THREE.CylinderGeometry(1.26, 1.26, 0.45, 14), darkFrame, side * 2.15, 0.58, 1.85, Math.PI / 2);
      add(new THREE.CylinderGeometry(1.24, 1.24, 0.5, 14), darkFrame, side * 2.15, 0.58, 6.25, Math.PI / 2);

      // Tobera y llama principal.
      const core = add(new THREE.CylinderGeometry(0.68, 0.85, 0.22, 14), thrusterCore, side * 2.15, 0.58, 6.55, Math.PI / 2);
      this.engineLights.push(core);
      const flame = add(new THREE.ConeGeometry(0.82, 5.2, 12, 1, true), jet, side * 2.15, 0.58, 9.15, Math.PI / 2);
      this.engineLights.push(flame);

      // Propulsor auxiliar inferior en cada góndola.
      const subCore = add(new THREE.CylinderGeometry(0.36, 0.44, 0.16, 10), cyanGlow, side * 2.15, -0.35, 6.38, Math.PI / 2);
      this.engineLights.push(subCore);
      const subFlame = add(new THREE.ConeGeometry(0.4, 3.1, 9, 1, true), jet, side * 2.15, -0.35, 7.95, Math.PI / 2);
      this.engineLights.push(subFlame);

      // Cañones gemelos montados en el ala.
      add(new THREE.BoxGeometry(1.35, 0.55, 2.8), darkFrame, side * 4.85, -0.35, -0.65, 0, -side * 0.22, 0);
      for (const twin of [-0.32, 0.32]) {
        add(
          new THREE.CylinderGeometry(0.16, 0.22, 3.8, 8),
          armor,
          side * 4.85 + twin,
          -0.35,
          -3.4,
          Math.PI / 2,
          0,
          0
        );
        add(
          new THREE.CylinderGeometry(0.21, 0.21, 0.28, 8),
          cyanGlow,
          side * 4.85 + twin,
          -0.35,
          -5.35,
          Math.PI / 2,
          0,
          0
        );
      }
    }

    // Estabilizador central trasero.
    add(new THREE.BoxGeometry(0.28, 2.1, 3.8), accent, 0, 1.65, 4.65, -0.15, 0, 0, true);
    add(new THREE.BoxGeometry(0.34, 0.14, 0.45), cyanGlow, 0, 2.65, 5.95);

    // 3. Tren de aterrizaje retráctil (3 apoyos).
    const gearMat = new THREE.MeshStandardMaterial({ color: 0x6a7b88, metalness: 0.65, roughness: 0.38 });
    for (const [gx, gz] of [[-2.4, 3.5], [2.4, 3.5], [0, -3.7]]) {
      add(new THREE.CylinderGeometry(0.14, 0.17, 1.6, 8), gearMat, gx, -1.58, gz, 0, 0, 0.05);
      add(new THREE.BoxGeometry(1.1, 0.2, 0.6), darkFrame, gx, -2.46, gz);
    }

    this.createWarpStreaks();
    this.group.position.set(0, 0, 0);
    scene.add(this.group);
  }

  createWarpStreaks() {
    const count = 170;
    const arr = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 210;
      const y = (Math.random() - 0.5) * 135;
      const z = (Math.random() - 0.5) * 420;
      arr.set([x, y, z, x, y, z + 35 + Math.random() * 110], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    this.warpMaterial = new THREE.LineBasicMaterial({
      color: 0x71c9f9,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.warpStreaks = new THREE.LineSegments(geo, this.warpMaterial);
    this.warpStreaks.visible = false;
    this.group.add(this.warpStreaks);
  }

  setPosition(position) {
    this.group.position.copy(position);
    this.velocity.set(0, 0, 0);
  }

  updateVisuals(time, velocityFraction, isWarp = false) {
    this.warpStreaks.visible = isWarp;
    this.warpMaterial.opacity = isWarp ? Math.min(0.58, 0.15 + velocityFraction * 0.43) : 0;
    this.warpStreaks.position.z = isWarp ? ((time * 470) % 340) - 170 : 0;

    const f = Math.max(0.1, Math.min(1, velocityFraction));
    for (const engine of this.engineLights) {
      if (engine.geometry.type === 'ConeGeometry') {
        engine.scale.set(1, Math.max(0.35, f * (0.92 + 0.14 * Math.sin(time * 35))), 1);
        engine.material.opacity = 0.26 + f * 0.5;
      } else {
        engine.scale.setScalar(0.9 + Math.sin(time * 17) * 0.06 + f * 0.4);
      }
    }
  }
}


/* === controls/FlightControls.js === */


const FLIGHT_MODES=Object.freeze([
  {label:'PRECISIÓN',speed:180},
  {label:'CRUCERO',speed:1100},
  {label:'RÁPIDO',speed:3600},
  {label:'HIPERIMPULSO',speed:10500},
]);

const VECTOR_UP=new THREE.Vector3(0,1,0);
const VECTOR_FORWARD=new THREE.Vector3(0,0,-1);
function surfaceTangent(direction,normal){
  const v=direction.clone().sub(normal.clone().multiplyScalar(direction.dot(normal)));
  if(v.lengthSq()<1e-8){
    v.copy(new THREE.Vector3(0,0,-1)).sub(normal.clone().multiplyScalar(-normal.z));
    if(v.lengthSq()<1e-8)v.set(1,0,0);
  }
  return v.normalize();
}

function segmentSphereHit(from,to,center,radius){
  const d=new THREE.Vector3().subVectors(to,from),len2=d.lengthSq();
  if(len2<1e-12)return from.distanceToSquared(center)<radius*radius;
  const t=THREE.MathUtils.clamp(new THREE.Vector3().subVectors(center,from).dot(d)/len2,0,1);
  return from.clone().addScaledVector(d,t).distanceToSquared(center)<radius*radius;
}

class FlightControls {
  constructor(ship,canvas,solarSystem,notify){
    this.ship=ship;this.canvas=canvas;this.solarSystem=solarSystem;this.notify=notify;
    this.keys=new Set();this.driveIndex=0;this.autopilot=false;this.target=null;this.waypoint=null;
    this.enabled=false;this.blocked=false;this.dragging=false;this.warpTime=0;this.clock=0;
    this.landing=null;this.atmosphereScan=null;this.atmosphereScans=new Set();
    this.hazard={level:0,label:'SEGURO',description:'',source:null};
    this.hazardCooldown=0;this.collisionCooldown=0;this.turbulence=0;
    this.landingPad=this.makeLandingPad();
    this.tmpTarget=new THREE.Vector3();
    this._onKeyDown=e=>{
      if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return;
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
      this.keys.add(e.code);
    };
    this._onKeyUp=e=>this.keys.delete(e.code);
    this._onBlur=()=>this.keys.clear();
    this._onMouseMove=e=>{
      if(!this.enabled||this.blocked)return;
      if(document.pointerLockElement===canvas||this.dragging){
        this.turnShip(e.movementX||0,e.movementY||0);
      }
    };
    this._onMouseDown=e=>{
      if(e.button!==0||!this.enabled||this.blocked)return;
      this.dragging=true;
      if(canvas.requestPointerLock){
        try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch{ /* Arrastrar sigue funcionando */ }
      }
    };
    this._onMouseUp=()=>{this.dragging=false;};
    this._onContextMenu=e=>e.preventDefault();
    window.addEventListener('keydown',this._onKeyDown);
    window.addEventListener('keyup',this._onKeyUp);
    window.addEventListener('blur',this._onBlur);
    canvas.addEventListener('mousemove',this._onMouseMove);
    canvas.addEventListener('mousedown',this._onMouseDown);
    window.addEventListener('mouseup',this._onMouseUp);
    canvas.addEventListener('contextmenu',this._onContextMenu);
  }
  makeLandingPad(){
    // Baliza superficial en la zona de descenso: acompaña la órbita/rotación.
    const pad=new THREE.Group();
    const mat=new THREE.MeshBasicMaterial({color:0x49f0c6,transparent:true,opacity:.7,depthWrite:false});
    const ring=new THREE.Mesh(new THREE.RingGeometry(2.8,4.0,64),mat);
    ring.rotation.x=-Math.PI/2;pad.add(ring);
    for(const x of [-3.6,3.6]){
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.15,.18,1.5,8),new THREE.MeshBasicMaterial({color:0x2d8db0}));
      pole.position.set(x,.65,0);pad.add(pole);
      const light=new THREE.Mesh(new THREE.SphereGeometry(.28,8,6),new THREE.MeshBasicMaterial({color:0x78ffe8}));
      light.position.set(x,1.55,0);pad.add(light);
    }
    pad.visible=false;this.solarSystem.scene.add(pad);return pad;
  }
  getLandingCandidate(){
    const {body}=this.solarSystem.getNearest(this.ship.group.position);
    if(!body)return null;
    const altitude=this.ship.group.position.distanceTo(body.mesh.position)-body.radius;
    const approachLimit=Math.max(510,body.radius*.75,body.ringOuterRadius?body.ringOuterRadius-body.radius+140:0);
    return altitude<=approachLimit?{body,altitude}:null;
  }
  updateLandingPad(){
    const s=this.landing;
    if(!s){this.landingPad.visible=false;return;}
    const normal=s.padLocalNormal.clone().applyQuaternion(s.body.orientation()).normalize();
    const center=s.body.mesh.position;
    const r=s.body.getSurfaceRadius(s.padLocalNormal);
    this.landingPad.visible=true;
    this.landingPad.position.copy(center).addScaledVector(normal,r+.19);
    // La baliza se apoya tangencialmente al suelo, independientemente del hemisferio.
    const tangent=surfaceTangent(s.forward,normal);
    const look=new THREE.Matrix4().lookAt(this.landingPad.position,this.landingPad.position.clone().add(tangent),normal);
    this.landingPad.quaternion.setFromRotationMatrix(look);
  }
  setDrive(index){if(Number.isInteger(index)&&index>=0&&index<FLIGHT_MODES.length)this.driveIndex=index;}
  setDestination(body){this.target=body;this.waypoint=null;if(this.autopilot)this.autopilot=false;}
  toggleAutopilot(){
    if(this.landing||this.atmosphereScan){this.notify('DESPEGA O FINALIZA EL ESCANEO ANTES DE ACTIVAR EL PILOTO');return false;}
    if(this.autopilot){this.autopilot=false;this.notify('PILOTO AUTOMÁTICO DESACTIVADO');return false;}
    if(!this.target){this.notify('SELECCIONA UN DESTINO EN EL MAPA (M)');return false;}
    this.autopilot=true;this.waypoint=null;this.notify(`RUTA AUTOMÁTICA: ${this.target.name.toUpperCase()}`);return true;
  }
  cancelAutopilot(){this.autopilot=false;this.waypoint=null;}
  turnShip(dx,dy){
    if(this.landing){
      if(this.landing.phase==='landed'){
        const normal=this.landing.localNormal.clone().applyQuaternion(this.landing.body.orientation()).normalize();
        const turn=new THREE.Quaternion().setFromAxisAngle(normal,-THREE.MathUtils.clamp(dx,-90,90)*.003);
        this.landing.forward.applyQuaternion(turn);
      }
      return;
    }
    const max=90, yaw=-THREE.MathUtils.clamp(dx,-max,max)*.0022;
    const pitch=-THREE.MathUtils.clamp(dy,-max,max)*.0022;
    this.ship.group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(VECTOR_UP,yaw));
    this.ship.group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch));
  }
  resetNearEarth(){
    const earth=this.solarSystem.getBody('Tierra'),mars=this.solarSystem.getBody('Marte');
    const start=earth.getPosition().add(new THREE.Vector3(10,38,260));
    this.landing=null;this.atmosphereScan=null;this.landingPad.visible=false;
    this.ship.setPosition(start);
    this.ship.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(start,mars.mesh.position,VECTOR_UP));
    this.cancelAutopilot();this.keys.clear();
    this.ship.integrity=100;this.hazard={level:0,label:'SEGURO',description:'',source:null};
    this.hazardCooldown=0;this.collisionCooldown=0;this.turbulence=0;
    if(this.upgradeSystem)this.upgradeSystem.onRescue();
  }
  toggleLanding(){
    if(!this.enabled)return;
    if(this.atmosphereScan){this.notify('ESCANEO ATMOSFÉRICO EN PROGRESO');return;}
    if(this.landing){
      if(this.landing.phase==='landed'){
        this.landing.phase='ascent';this.ship.velocity.set(0,0,0);window.SQAudio?.liftoff();
        this.notify(`DESPEGANDO DE ${this.landing.body.name.toUpperCase()}`);
      }else this.notify('MANIOBRA EN CURSO: ESPERA EL CONTACTO O LA SALIDA');
      return;
    }
    const candidate=this.getLandingCandidate();
    if(!candidate){this.notify('ACÉRCATE A UN PLANETA O LA LUNA: USA MAPA (M) Y PILOTO (G)');return;}
    const {body}=candidate;
    this.cancelAutopilot();this.ship.velocity.set(0,0,0);this.keys.clear();
    const localNormal=body.surfaceNormalAt(this.ship.group.position);
    const normal=localNormal.clone().applyQuaternion(body.orientation()).normalize();
    if(!body.isRocky){
      // Gigantes gaseosos: vuelo de reconocimiento, sin fingir suelo sólido.
      this.atmosphereScan={body,localNormal,offset:Math.max(50,candidate.altitude),remaining:5};
      this.notify(`SONDEO ATMOSFÉRICO INICIADO: ${body.name.toUpperCase()}`);
      return;
    }
    const surfaceRadius=body.getSurfaceRadius(localNormal);
    const startAltitude=Math.max(1.05,this.ship.group.position.distanceTo(body.mesh.position)-surfaceRadius);
    const forward=surfaceTangent(VECTOR_FORWARD.clone().applyQuaternion(this.ship.group.quaternion),normal);
    this.landing={body,localNormal,padLocalNormal:localNormal.clone(),altitude:startAltitude,
      phase:'descent',forward,elapsed:0};
    this.notify(`DESCENSO GUIADO HACIA ${body.name.toUpperCase()} · ESPERA EL ATERRIZAJE`);
    this.updateLandingPad();
  }
  updateSurface(dt){
    const s=this.landing;
    if(!s)return {arrived:null,collision:null};
    const body=s.body,orient=body.orientation();
    let normal=s.localNormal.clone().applyQuaternion(orient).normalize();
    if(!this.blocked){
      s.elapsed+=dt;
      if(s.phase==='descent'){
        const rate=s.altitude>65?78:s.altitude>13?17:3.8;
        s.altitude=Math.max(.42,s.altitude-rate*dt);
        if(s.altitude<=.421){s.phase='landed';s.altitude=.42;this.notify(`ATERRIZAJE EXITOSO EN ${body.name.toUpperCase()} · WASD EXPLORA · L DESPEGA`);window.SQAudio?.landing();}
      }else if(s.phase==='ascent'){
        s.altitude=Math.min(200,s.altitude+(s.altitude<17?13:s.altitude<75?50:110)*dt);
        if(s.altitude>=200){
          this.landing=null;this.landingPad.visible=false;
          this.ship.velocity.copy(normal).multiplyScalar(24);
          this.notify(`DESPEGUE COMPLETADO: ${body.name.toUpperCase()} · VUELO LIBRE`);
          return {arrived:null,collision:null};
        }
      }else if(s.phase==='landed'){
        if(this.keys.has('ArrowLeft')||this.keys.has('ArrowRight')){
          const yaw=(Number(this.keys.has('ArrowLeft'))-Number(this.keys.has('ArrowRight')))*dt*.9;
          s.forward.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(normal,yaw));
        }
        const forward=surfaceTangent(s.forward,normal);
        const right=forward.clone().cross(normal).normalize();
        const along=Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS'));
        const across=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'));
        const motion=forward.clone().multiplyScalar(along).addScaledVector(right,across);
        if(motion.lengthSq()>0){
          const move=motion.normalize().multiplyScalar(8);
          const before=this.ship.group.position.clone();
          normal=normal.addScaledVector(move,dt/Math.max(1,body.radius)).normalize();
          s.localNormal=normal.clone().applyQuaternion(body.orientation().conjugate()).normalize();
          s.forward=surfaceTangent(s.forward,normal);
          this.ship.travelled+=before.distanceTo(body.mesh.position.clone().addScaledVector(normal,body.radius+s.altitude));
          this.ship.velocity.copy(move);
        }else this.ship.velocity.set(0,0,0);
      }
    }
    // Sigue la traslación orbital y la rotación del planeta incluso con el mapa abierto.
    normal=s.localNormal.clone().applyQuaternion(body.orientation()).normalize();
    s.forward=surfaceTangent(s.forward,normal);
    const radius=body.getSurfaceRadius(s.localNormal);
    this.ship.group.position.copy(body.mesh.position).addScaledVector(normal,radius+s.altitude);
    const lookAt=this.ship.group.position.clone().add(s.forward);
    const aligned=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.ship.group.position,lookAt,normal));
    this.ship.group.quaternion.slerp(aligned,this.blocked?1:1-Math.exp(-dt*3.4));
    this.updateLandingPad();
    this.ship.updateVisuals(this.clock,s.phase==='ascent'?.2:.02,false);
    return {arrived:null,collision:null};
  }
  updateScan(dt){
    const scan=this.atmosphereScan;
    if(!scan)return;
    const normal=scan.localNormal.clone().applyQuaternion(scan.body.orientation()).normalize();
    this.ship.group.position.copy(scan.body.mesh.position).addScaledVector(normal,scan.body.radius+scan.offset);
    this.ship.velocity.set(0,0,0);
    if(this.blocked)return;
    scan.remaining=Math.max(0,scan.remaining-dt);
    if(scan.remaining===0){
      this.atmosphereScans.add(scan.body.name);
      this.atmosphereScan=null;
      this.notify(`ATMÓSFERA ANALIZADA: ${scan.body.name.toUpperCase()} · RESULTADO REGISTRADO`);
    }
  }
  updateHazards(dt,collisionName=null,impactSpeed=0){
    // Distancias en unidades de videojuego. No representan temperaturas físicas.
    const ship=this.ship,system=this.solarSystem,pos=ship.group.position;
    const altitudeSun=Math.max(0,pos.length()-system.sunRadius);
    const sunWarning=1550,sunDamage=700;
    let risk=0,description='',source=null,dps=0;
    if(altitudeSun<sunWarning){
      const closeness=THREE.MathUtils.clamp((sunWarning-altitudeSun)/sunWarning,0,1);
      risk=closeness<.44?1:closeness<.72?2:3;
      description=risk===1?'RADIACIÓN SOLAR EN AUMENTO':risk===2?'TEMPERATURA EXTERNA CRÍTICA':'ALERTA: CALOR SOLAR EXTREMO · ALÉJATE';
      source='Sol';
      if(altitudeSun<sunDamage){
        dps=5+38*(1-altitudeSun/sunDamage);
      }
    }
    // Presión atmosférica y turbulencia: sobrevuelo seguro a mayor altura.
    for(const body of system.bodies){
      if(body.isRocky)continue;
      const altitude=pos.distanceTo(body.mesh.position)-body.radius;
      const warn=Math.max(220,body.radius*.54),damage=Math.max(70,body.radius*.15);
      if(altitude>=warn)continue;
      const closeness=THREE.MathUtils.clamp((warn-altitude)/warn,0,1);
      const gasLevel=closeness<.40?1:closeness<.75?2:3;
      if(gasLevel>=risk){
        risk=gasLevel;source=body.name;
        description=gasLevel===1?`ATMÓSFERA DE ${body.name.toUpperCase()} · PRECAUCIÓN`:
          gasLevel===2?`TURBULENCIA Y PRESIÓN EN ${body.name.toUpperCase()}`:
          `PRESIÓN EXTREMA EN ${body.name.toUpperCase()} · ASCENDER`;
      }
      if(altitude<damage) dps=Math.max(dps,4+28*(1-THREE.MathUtils.clamp(altitude/damage,0,1)));
    }
    this.collisionCooldown=Math.max(0,this.collisionCooldown-dt);
    if(collisionName&&this.collisionCooldown===0){
      // Un impacto a velocidad importante consume blindaje, no atraviesa el astro.
      const impactDamage=collisionName==='Sol'?Math.max(350,(this.upgradeSystem?.shieldMax||100)+125):
        Math.max(115,.59*((this.upgradeSystem?.shieldMax||100)+100)+Math.min(95,impactSpeed*.018));
      if(this.upgradeSystem)this.upgradeSystem.takeDamage(impactDamage,collisionName);
      else ship.integrity=Math.max(0,ship.integrity-impactDamage);
      this.collisionCooldown=1.6;
      risk=3;source=collisionName;
      description=`COLISIÓN GRAVE CON ${collisionName.toUpperCase()} · ${Math.round(impactSpeed)} U/S · RIESGO DE DESTRUCCIÓN`;
    }
    // El movimiento atmosférico añade una leve sacudida visual de cámara (sin modificar
    // la posición de la nave ni la precisión del piloto automático).
    const old=this.hazard;
    this.hazard={level:risk,label:risk===0?'SEGURO':risk===1?'PRECAUCIÓN':risk===2?'PELIGRO':'PELIGRO EXTREMO',description,source};
    this.turbulence=(risk&&source!=='Sol')?THREE.MathUtils.clamp(risk*.14,0,.45):0;
    if(dps>0){if(this.upgradeSystem)this.upgradeSystem.takeDamage(dps*dt,source||'entorno');else ship.integrity=Math.max(0,ship.integrity-dps*dt);}
    this.hazardCooldown=Math.max(0,this.hazardCooldown-dt);
    if(risk>=2&&this.hazardCooldown===0&&(!old||old.level!==risk||old.source!==source)){
      this.notify(description);this.hazardCooldown=6;
    }
    if(ship.integrity<=0){
      this.notify('SISTEMAS CRÍTICOS: RESCATE AUTOMÁTICO A LA TIERRA');
      this.resetNearEarth();
    }
  }
  update(dt){
    this.clock+=dt;if(!this.enabled)return {arrived:null,collision:null};
    if(this.landing){const result=this.updateSurface(dt);if(!this.blocked)this.updateHazards(dt);return result;}
    if(this.atmosphereScan){this.updateScan(dt);if(!this.blocked)this.updateHazards(dt);return {arrived:null,collision:null};}
    if(this.blocked)return {arrived:null,collision:null};
    const ship=this.ship,q=ship.group.quaternion;
    // La orientación está disponible también sin captura de ratón.
    const yaw=(Number(this.keys.has('ArrowLeft'))-Number(this.keys.has('ArrowRight')))*1.25*dt;
    const pitch=(Number(this.keys.has('ArrowUp'))-Number(this.keys.has('ArrowDown')))*1.25*dt;
    const roll=(Number(this.keys.has('KeyQ'))-Number(this.keys.has('KeyE')))*1.45*dt;
    if(yaw)q.multiply(new THREE.Quaternion().setFromAxisAngle(VECTOR_UP,yaw));
    if(pitch)q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch));
    if(roll)q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),roll));
    q.normalize();
    const manual=this.keys.has('KeyW')||this.keys.has('KeyS')||this.keys.has('KeyA')||this.keys.has('KeyD')||this.keys.has('Space')||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight');
    if(manual&&this.autopilot){this.cancelAutopilot();this.notify('CONTROL MANUAL RECUPERADO');}
    const maxSpeed=FLIGHT_MODES[this.driveIndex].speed*(this.upgradeSystem?.engineMultiplier||1);
    let desired=new THREE.Vector3();let arrived=null;
    if(this.autopilot&&this.target){
      const targetPosition=this.target.getPosition();
      const targetDistance=ship.group.position.distanceTo(targetPosition);
      const safe=this.target.getNavigationRadius();
      if(targetDistance<=safe+12){
        this.autopilot=false;this.waypoint=null;ship.velocity.set(0,0,0);
        arrived=this.target.name;this.notify(`LLEGADA CONFIRMADA: ${arrived.toUpperCase()}`);
      }else{
        if(this.waypoint&&ship.group.position.distanceTo(this.waypoint)<90)this.waypoint=null;
        if(!this.waypoint){
          // Planificador simple: rodear el Sol u otro planeta si la recta de vuelo
          // atraviesa su zona de seguridad. No atraviesa astros en hiperimpulso.
          const obstacles=[{name:'Sol',center:new THREE.Vector3(0,0,0),radius:this.solarSystem.sunRadius+760},
            ...this.solarSystem.getNavigableBodies().filter(b=>b!==this.target).map(b=>({name:b.name,center:b.mesh.position,radius:b.radius+(b.name==='Luna'?40:145)}))];
          for(const ob of obstacles){
            if(segmentSphereHit(ship.group.position,targetPosition,ob.center,ob.radius)){
              this.waypoint=ob.center.clone().add(new THREE.Vector3(0,ob.radius+390,0));
              this.notify(`RUTA DE SEGURIDAD: DESVÍO ALREDEDOR DE ${ob.name.toUpperCase()}`);
              break;
            }
          }
        }
        const goal=this.waypoint||targetPosition;
        const delta=goal.clone().sub(ship.group.position);
        const distance=delta.length();
        const direction=delta.multiplyScalar(1/Math.max(distance,1e-6));
        const lookTarget=ship.group.position.clone().add(direction);
        const lookQuat=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ship.group.position,lookTarget,VECTOR_UP));
        q.slerp(lookQuat,1-Math.exp(-dt*1.6));
        const brakingDistance=this.waypoint?Math.max(0,distance-70):Math.max(0,targetDistance-safe);
        const speed=Math.min(maxSpeed,Math.max(18,brakingDistance*1.65));
        desired.copy(direction).multiplyScalar(speed);
      }
    }else{
      const local=new THREE.Vector3(
        Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),
        Number(this.keys.has('Space'))-Number(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')),
        Number(this.keys.has('KeyS'))-Number(this.keys.has('KeyW'))
      );
      if(local.lengthSq()>0){local.normalize().applyQuaternion(q).multiplyScalar(maxSpeed);desired.copy(local);}
    }
    if(this.upgradeSystem?.fuel<=0){desired.set(0,0,0);this.cancelAutopilot();}
    const rate=this.autopilot?4.8:2.9;
    ship.velocity.lerp(desired,1-Math.exp(-dt*rate));
    if(ship.velocity.lengthSq()<.02)ship.velocity.set(0,0,0);
    const from=ship.group.position.clone();
    const impactSpeed=ship.velocity.length();
    const to=from.clone().addScaledVector(ship.velocity,dt);
    // Barrido contra esferas para que hiperimpulso no atraviese un planeta.
    let hit=null;
    for(const object of [{name:'Sol',radius:this.solarSystem.sunRadius,position:new THREE.Vector3(0,0,0)},
      ...this.solarSystem.getNavigableBodies().map(b=>({name:b.name,radius:b.getCollisionRadius(),position:b.mesh.position}))]){
      const radius=object.name==='Sol'?object.radius+25:object.radius;
      if(segmentSphereHit(from,to,object.position,radius)){
        const normal=from.clone().sub(object.position);
        if(normal.lengthSq()<1e-9)normal.set(0,1,0);
        normal.normalize();
        // No permitir entrada al cuerpo, aunque el segmento abarque miles de unidades.
        ship.group.position.copy(object.position).addScaledVector(normal,radius+1);
        ship.velocity.set(0,0,0);
        this.cancelAutopilot();hit=object.name;this.notify(`PROXIMIDAD PELIGROSA: ${hit.toUpperCase()}`);
        break;
      }
    }
    if(!hit)ship.group.position.copy(to);
    ship.travelled+=from.distanceTo(ship.group.position);
    const speed=ship.velocity.length();
    ship.updateVisuals(this.clock,Math.min(1,speed/Math.max(1,maxSpeed)),this.driveIndex===3&&speed>550);
    this.warpTime=(this.driveIndex===3&&speed>500)?this.warpTime+dt:0;
    this.updateHazards(dt,hit,impactSpeed);
    return {arrived,collision:hit};
  }
}


/* === controls/FlightCamera.js === */


const CAMERA_NAMES=['CÁMARA EXTERNA','VISTA DE CABINA','VISTA PANORÁMICA'];
class FlightCamera{
  constructor(camera,ship,system,flight){
    this.camera=camera;this.ship=ship;this.system=system;this.flight=flight;
    this.mode=0;this.justSwitched=true;this.lastLandingPhase=null;
  }
  cycle(){this.mode=(this.mode+1)%3;this.justSwitched=true;}
  // La cámara jamás debe quedar bajo la superficie, tampoco al aterrizar en
  // el hemisferio inferior o en un planeta de gran inclinación axial.
  clampAboveBodies(pos,margin=1.8){
    const bodies=[{mesh:{position:new THREE.Vector3(0,0,0)},radius:this.system.sunRadius},...this.system.getNavigableBodies()];
    for(const body of bodies){
      const delta=pos.clone().sub(body.mesh.position);
      const floor=body.radius+margin+(body.isRocky?body.radius*.016:0);
      if(delta.lengthSq()<floor*floor){
        if(delta.lengthSq()<1e-9)delta.set(0,1,0);
        pos.copy(body.mesh.position).addScaledVector(delta.normalize(),floor);
      }
    }
    return pos;
  }
  update(dt){
    const ship=this.ship.group,flight=this.flight;
    const landed=flight.landing;
    const currentPhase=landed?.phase||'space';
    if(currentPhase!==this.lastLandingPhase){this.justSwitched=true;this.lastLandingPhase=currentPhase;}
    let pos,focus,up=new THREE.Vector3(0,1,0);
    if(landed){
      const normal=landed.localNormal.clone().applyQuaternion(landed.body.orientation()).normalize();
      const forward=surfaceTangent(landed.forward,normal);
      up=normal;
      // Cámara flotante sobre el terreno, detrás de la nave en dirección
      // tangencial, con la mirada dirigida por encima del horizonte.
      if(this.mode===0){
        pos=ship.position.clone().addScaledVector(normal,2.8).addScaledVector(forward,-5.5);
        focus=ship.position.clone().addScaledVector(normal,1).addScaledVector(forward,8);
      }else if(this.mode===1){
        pos=ship.position.clone().addScaledVector(normal,.32).addScaledVector(forward,.3);
        focus=ship.position.clone().addScaledVector(normal,.46).addScaledVector(forward,18);
      }else{
        pos=ship.position.clone().addScaledVector(normal,6.5).addScaledVector(forward,-13);
        focus=ship.position.clone().addScaledVector(normal,.9).addScaledVector(forward,8);
      }
    }else{
      let offset,look;
      // Perspectiva estable, independiente de la velocidad: el crucero y
      // el hiperimpulso no producen retraso de seguimiento por interpolación.
      if(this.mode===0){offset=new THREE.Vector3(0,1.10,4.75);look=new THREE.Vector3(0,.13,-8);}
      else if(this.mode===1){offset=new THREE.Vector3(0,.24,-.48);look=new THREE.Vector3(0,.18,-18);}
      else{offset=new THREE.Vector3(0,5.6,11.5);look=new THREE.Vector3(0,.25,-12);}
      pos=offset.applyQuaternion(ship.quaternion).add(ship.position);
      focus=look.applyQuaternion(ship.quaternion).add(ship.position);
      if(flight.atmosphereScan){
        const scan=flight.atmosphereScan;
        up=scan.localNormal.clone().applyQuaternion(scan.body.orientation()).normalize();
      }
    }
    pos=this.clampAboveBodies(pos,this.mode===1?.65:1.8);
    // La cámara se traslada a la vez que la nave en cada fotograma, sin
    // quedarse atrás. Solo se suaviza la orientación para evitar vibraciones.
    this.camera.position.copy(pos);
    this.ship.model.visible=this.mode!==1;
    const quat=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos,focus,up));
    const alpha=this.justSwitched?1:1-Math.exp(-dt*(landed?10:15));
    this.camera.quaternion.slerp(quat,alpha);
    const nextFov=this.ship.warpStreaks.visible?76:(landed?65:68);
    if(Math.abs(this.camera.fov-nextFov)>.05){
      this.camera.fov+=(nextFov-this.camera.fov)*Math.min(1,dt*5);
      this.camera.updateProjectionMatrix();
    }
    this.justSwitched=false;
  }
}


/* === core/MissionManager.js === */

/** La misión se valida por proximidad real de la nave, nunca por selección en el mapa. */
/* HISTORIA: la Tierra sufre una crisis de energía del núcleo atmosférico.
   SQ-01 debe recuperar 7 componentes; la Tierra NO aporta materiales.
   Recursos inspirados en química real, uso ficticio en la tecnología del juego.
   Importante: «uranio» NO se obtiene automáticamente de Urano. */
const RESCUE_RESOURCES=Object.freeze([
  {name:'Mercurio',material:'Cristal de hierro-níquel',method:'surface',description:'Aterriza en Mercurio, encuentra el depósito y recoge el cristal metálico con F.'},
  {name:'Venus',material:'Compuesto de azufre',method:'surface',description:'Aterriza en Venus y recupera el compuesto protegido de las altas temperaturas.'},
  {name:'Marte',material:'Hematita marciana',method:'surface',description:'Aterriza en Marte y extrae la muestra de hematita del yacimiento marcado.'},
  {name:'Júpiter',material:'Cápsula de hidrógeno',method:'orbit',description:'Localiza la cápsula orbital de Júpiter, acércate y recógela con F: no hay superficie sólida.'},
  {name:'Saturno',material:'Muestra de hielo de los anillos',method:'orbit',description:'Recupera una cápsula de hielo en la órbita de Saturno, fuera de los anillos.'},
  {name:'Urano',material:'Cápsula de metano',method:'orbit',description:'Recoge el contenedor orbital de metano del gigante helado Urano.'},
  {name:'Neptuno',material:'Cristales de metano',method:'orbit',description:'Intercepta una cápsula científica en órbita de Neptuno y recupera sus cristales.'}
]);
const MISSION_DEFINITIONS=Object.freeze([
  ...RESCUE_RESOURCES.map((r,i)=>({title:`RECUPERAR: ${r.name.toUpperCase()}`,description:`${r.material}. ${r.description}`,points:200+i*75,goal:1,key:r.name,
    progress:(s)=>Number(s.materials?.has(r.name)||false)})),
  {title:'OPERACIÓN SALVAR LA TIERRA',description:'Vuelve a la Tierra con los siete recursos y pulsa F cerca de la Tierra o en la estación ORIÓN para entregar la carga y activar el estabilizador.',points:1500,goal:1,key:'Tierra',progress:(s)=>Number(!!s.earthSaved)}
]);

class MissionManager{
  constructor(notify){this.notify=notify;this.visited=new Set();this.lunarLanding=false;this.distance=0;this.score=0;this.index=0;this.completed=[];this.materials=new Set();this.earthSaved=false;}
  update(ship,system,flight,expansion){
    if(!this.lunarLanding&&flight.landing?.body.name==='Luna'&&flight.landing.phase==='landed'){
      this.lunarLanding=true;this.score+=200;this.notify('ATERRIZAJE LUNAR · BONIFICACIÓN +200');
    }
    this.distance=ship.travelled;
    for(const body of system.bodies){if(!this.visited.has(body.name)&&ship.group.position.distanceTo(body.mesh.position)<=body.getVisitRadius())this.visited.add(body.name);}
    if(expansion)this.materials=expansion.materials;
    while(this.index<MISSION_DEFINITIONS.length){
      const m=MISSION_DEFINITIONS[this.index];
      if(m.progress(this)<m.goal)break;
      this.completed.push(m.title);this.score+=m.points;this.index++;
      this.notify(`MISIÓN COMPLETADA: ${m.title} · +${m.points} PTS`);
    }
  }
  getCurrent(){return MISSION_DEFINITIONS[this.index]||null;}
  getProgress(){const m=this.getCurrent();return m?m.progress(this):1;}
}


/* === ui/NavigationMap.js === */


const COLORS={Mercurio:'#b0aaa1',Venus:'#e6bc75',Tierra:'#58aafa',Marte:'#e18459',Júpiter:'#ddb58a',Saturno:'#ead4a0',Urano:'#72e4ea',Neptuno:'#647ff3'};

class NavigationMap{
  constructor(game){
    this.game=game;this.panel=document.getElementById('mapPanel');
    this.canvas=document.getElementById('mapCanvas');this.ctx=this.canvas.getContext('2d');
    this.dest=document.getElementById('mapDestination');this.distance=document.getElementById('mapDistance');
    this.markerPositions=[];this.timer=0;this.opened=false;
    const list=document.getElementById('planetButtons');
    for(const data of [...PLANET_DATA,{name:'Luna'}]){
      const btn=document.createElement('button');btn.type='button';btn.textContent=data.name;
      btn.dataset.planet=data.name;btn.setAttribute('aria-label',`Seleccionar ${data.name}`);
      btn.addEventListener('click',()=>this.select(data.name));list.appendChild(btn);
    }
    this.canvas.addEventListener('click',(e)=>{
      const rect=this.canvas.getBoundingClientRect();
      const x=(e.clientX-rect.left)*this.canvas.width/rect.width;
      const y=(e.clientY-rect.top)*this.canvas.height/rect.height;
      const found=this.markerPositions.filter(p=>Math.hypot(p.x-x,p.y-y)<19)
        .sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
      if(found)this.select(found.name);
    });
    document.getElementById('mapClose').addEventListener('click',()=>this.close());
    document.getElementById('mapCloseSecondary').addEventListener('click',()=>this.close());
    document.getElementById('mapAutopilot').addEventListener('click',()=>{
      if(!this.game.flight.target){this.game.toast('ELIGE UN PLANETA ANTES DE TRAZAR LA RUTA');return;}
      if(!this.game.flight.autopilot)this.game.flight.toggleAutopilot();
      this.close();this.game.updateHUD();
    });
  }
  select(name){
    const body=this.game.system.getBody(name);
    if(!body)return;
    this.game.flight.setDestination(body);this.game.toast(`DESTINO ASIGNADO: ${name.toUpperCase()}`);
    this.updateDestination();this.updateButtons();this.draw();this.game.updateHUD();
  }
  updateButtons(){
    document.querySelectorAll('#planetButtons button').forEach(btn=>{
      btn.classList.toggle('selected',this.game.flight.target?.name===btn.dataset.planet);
    });
  }
  open(){this.opened=true;this.panel.classList.remove('hidden');this.updateButtons();this.updateDestination();this.draw();this.game.updateBlocked();}
  close(){this.opened=false;this.panel.classList.add('hidden');this.game.updateBlocked();}
  toggle(){this.opened?this.close():this.open();}
  updateDestination(){
    const target=this.game.flight.target;
    this.dest.textContent=target?.name.toUpperCase()||'SIN DESTINO';
    const spec=RESCUE_RESOURCES.find(r=>r.name===target?.name);
    const stat=spec?(this.game.expansion?.materials.has(spec.name)?' · RECURSO OBTENIDO':` · RECURSO: ${spec.material}`):target?.name==='Tierra'?' · ENTREGA FINAL EN LA TIERRA':'';
    this.distance.textContent=target?`${Math.round(target.mesh.position.distanceTo(this.game.ship.group.position)).toLocaleString('es-PE')} unidades · ${stat}`:'Selecciona un planeta';
  }
  update(dt){if(!this.opened)return;this.timer+=dt;if(this.timer>.14){this.timer=0;this.updateDestination();this.draw();}}
  draw(){
    const ctx=this.ctx,{width:w,height:h}=this.canvas;
    const cx=w*.49,cy=h*.49,max=Math.min(w,h)*.43;
    ctx.clearRect(0,0,w,h);
    // Estrellas tenues: posiciones deterministas para que el mapa no parpadee.
    for(let i=0;i<190;i++){
      const x=(i*183.71+29)%w,y=(i*271.93+91)%h;
      ctx.fillStyle=i%4===0?'#4677a8':'#294763';ctx.fillRect(x,y,i%7===0?2:1,i%7===0?2:1);
    }
    ctx.save();ctx.translate(cx,cy);
    const projectedRadius=distance=>Math.sqrt(distance/88350)*max;
    for(const body of this.game.system.bodies){
      const r=projectedRadius(body.distance);
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
      ctx.strokeStyle='#27445f';ctx.lineWidth=1.2;ctx.stroke();
    }
    const sun=ctx.createRadialGradient(0,0,1,0,0,19);
    sun.addColorStop(0,'#fffbd3');sun.addColorStop(.39,'#f3b447');sun.addColorStop(1,'#d2722300');
    ctx.fillStyle=sun;ctx.beginPath();ctx.arc(0,0,19,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ffda79';ctx.font='bold 12px Rajdhani,Arial';ctx.fillText('SOL',16,-13);
    this.markerPositions=[];
    for(const body of this.game.system.bodies){
      const r=projectedRadius(body.distance),x=r*Math.cos(body.angle),y=r*Math.sin(body.angle);
      const selected=this.game.flight.target===body;
      ctx.beginPath();ctx.arc(x,y,selected?8:5,0,Math.PI*2);
      ctx.fillStyle=COLORS[body.name];ctx.fill();
      if(selected){ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.strokeStyle='#75e4fc';ctx.lineWidth=1.6;ctx.stroke();}
      ctx.font='12px Rajdhani,Arial';ctx.textAlign=x>0?'left':'right';ctx.fillStyle=selected?'#e1f7ff':'#afc9db';
      ctx.fillText(body.name,x+(x>0?10:-10),y-10);
      this.markerPositions.push({name:body.name,x:cx+x,y:cy+y});
    }
    // En el mapa radial la separación lunar se amplifica para distinguirla de la Tierra.
    const earth=this.game.system.getBody('Tierra');
    const earthR=projectedRadius(earth.distance);
    const ex=earthR*Math.cos(earth.angle),ey=earthR*Math.sin(earth.angle);
    const moon=this.game.system.moonBody;
    const moonDelta=moon.mesh.position.clone().sub(earth.mesh.position);
    const moonAngle=Math.atan2(moonDelta.z,moonDelta.x);
    const mx=ex+27*Math.cos(moonAngle),my=ey+27*Math.sin(moonAngle);
    const moonSelected=this.game.flight.target===moon;
    ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(mx,my);ctx.strokeStyle='#7189a6';ctx.lineWidth=1;ctx.stroke();
    ctx.beginPath();ctx.arc(mx,my,moonSelected?7:5,0,Math.PI*2);
    ctx.fillStyle='#c7d1e0';ctx.fill();
    if(moonSelected){ctx.beginPath();ctx.arc(mx,my,12,0,Math.PI*2);ctx.strokeStyle='#75e4fc';ctx.lineWidth=1.6;ctx.stroke();}
    ctx.font='12px Rajdhani,Arial';ctx.textAlign='left';ctx.fillStyle=moonSelected?'#e1f7ff':'#c0d1e3';ctx.fillText('Luna',mx+9,my+13);
    this.markerPositions.push({name:'Luna',x:cx+mx,y:cy+my});
    const ship=this.game.ship.group.position;
    let r=projectedRadius(Math.hypot(ship.x,ship.z));
    r=Math.min(max*1.07,r);
    const a=Math.atan2(ship.z,ship.x),sx=r*Math.cos(a),sy=r*Math.sin(a);
    if(this.game.flight.target){
      const target=this.game.flight.target;
      const targetMarker=this.markerPositions.find(m=>m.name===target.name);
      const tx=targetMarker?targetMarker.x-cx:projectedRadius(target.distance)*Math.cos(target.angle);
      const ty=targetMarker?targetMarker.y-cy:projectedRadius(target.distance)*Math.sin(target.angle);
      ctx.beginPath();ctx.moveTo(sx,sy);
      if(this.game.flight.waypoint){
        const wp=this.game.flight.waypoint;
        const rr=Math.min(max*1.07,projectedRadius(Math.hypot(wp.x,wp.z)));
        const aa=Math.atan2(wp.z,wp.x);
        ctx.lineTo(rr*Math.cos(aa),rr*Math.sin(aa));
      }
      ctx.lineTo(tx,ty);ctx.strokeStyle='#53d8f9';ctx.setLineDash([7,6]);ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
    }
    ctx.save();ctx.translate(sx,sy);ctx.rotate(a+Math.PI/2);
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(6,8);ctx.lineTo(0,4);ctx.lineTo(-6,8);ctx.closePath();
    ctx.fillStyle='#e8ffff';ctx.fill();ctx.strokeStyle='#39d6fc';ctx.lineWidth=1.7;ctx.stroke();ctx.restore();
    if(this.game.combat){for(const foe of this.game.combat.enemies){if(!foe.active)continue;const ep=foe.mesh.position,rr=Math.min(max*1.07,projectedRadius(Math.hypot(ep.x,ep.z))),aa=Math.atan2(ep.z,ep.x);ctx.beginPath();ctx.arc(rr*Math.cos(aa),rr*Math.sin(aa),4.5,0,Math.PI*2);ctx.fillStyle='#ff5c91';ctx.fill();}for(const rock of this.game.combat.meteors){if(!rock.active)continue;const ep=rock.mesh.position,rr=Math.min(max*1.07,projectedRadius(Math.hypot(ep.x,ep.z))),aa=Math.atan2(ep.z,ep.x);ctx.fillStyle='#ffc46b';ctx.fillRect(rr*Math.cos(aa)-2,rr*Math.sin(aa)-2,4,4);}}
    ctx.textAlign='left';ctx.font='bold 13px Rajdhani,Arial';ctx.fillStyle='#95efff';ctx.fillText('SQ-01',sx+12,sy+4);
    ctx.restore();
  }
}


/* === core/GameManager.js === */






/* === ODISEA EXPANDIDA: supervivencia, estaciones, ciencia y guardado local === */
const SQ_SAVE_KEY='solarquest_odyssey_rescate_v6';
const SQ_LEGACY_SAVE_KEY='solarquest_odyssey_odisea_v3';
const SCIENCE_TARGETS=[
  ['Luna','Muestra lunar','Recoge un cristal en la Luna'],
  ['Marte','Geología marciana','Recoge una muestra mineral de Marte'],
  ['Mercurio','Mineralogía de Mercurio','Analiza su terreno rocoso'],
  ['Venus','Investigación de Venus','Analiza una formación superficial'],
  ['Tierra','Biosfera terrestre','Recoge una muestra terrestre'],
  ['Júpiter','Sonda de Júpiter','Completa el sondeo atmosférico'],
  ['Saturno','Sonda de Saturno','Completa el sondeo atmosférico'],
  ['Urano','Sonda de Urano','Completa el sondeo atmosférico'],
  ['Neptuno','Sonda de Neptuno','Completa el sondeo atmosférico'],
  ['Cinturón','Análisis de asteroides','Escanea el cinturón entre Marte y Júpiter'],
  ['Sol','Espectrometría solar','Toma lecturas a una distancia segura del Sol']
];
class ExpansionSystems{
  constructor(game){
    this.game=game;this.fuelMax=100;this.fuel=100;this.shieldMax=100;this.shield=100;
    this.credits=80;this.engineLevel=0;this.tankLevel=0;this.shieldLevel=0;this.paintLevel=0;
    this.science=new Set();this.materials=new Set();this.dockedAt=null;this.stations=[];this.asteroids=[];this.orbitCaches=[];
    this.saveElapsed=0;this.interactionTip='';this.prompt='';this.panelOpen=false;
    this.lastDamage=-100;this.stormEnd=0;this.nextStorm=115;this.lastAsteroidHit=-100;
    this.stationVisited=new Set();this.siteBody=null;this.siteNormal=null;this.prevLandingKey='';
    this.savedPosition=null;this.engineMultiplier=1;
    this.bindControls();this.createStations();this.createAsteroids();this.createSite();this.createOrbitCaches();this.createEarthShield();this.load();
    this.applyUpgrades();this.updateUI();
    game.flight.upgradeSystem=this;
  }
  get ship(){return this.game.ship;}
  get flight(){return this.game.flight;}
  get system(){return this.game.system;}
  notice(text){this.game.toast(text);}
  makeGlowSprite(colorInner='rgba(114,255,224,0.85)',colorMid='rgba(69,223,233,0.28)',scale=42){
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
    const ctx=canvas.getContext('2d');
    const grad=ctx.createRadialGradient(64,64,6,64,64,64);
    grad.addColorStop(0,colorInner);grad.addColorStop(0.45,colorMid);grad.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:new THREE.CanvasTexture(canvas),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false
    }));
    sprite.scale.set(scale,scale,1);return sprite;
  }
  createEarthShield(){
    const earth=this.system.getBody('Tierra');
    if(!earth)return;
    const shieldGeo=new THREE.SphereGeometry(earth.radius*1.07,36,28);
    this.earthShieldMat=new THREE.MeshBasicMaterial({
      color:0xf65d61,transparent:true,opacity:0.16,depthWrite:false
    });
    this.earthShield=new THREE.Mesh(shieldGeo,this.earthShieldMat);
    this.earthShield.name='Escudo atmosférico terrestre';
    earth.mesh.add(this.earthShield);
  }
  buildStation(name,planet,local){
    const node=new THREE.Group();node.name='Estación espacial '+name;
    const shell=new THREE.MeshStandardMaterial({color:0xa1b9ca,metalness:.65,roughness:.28});
    const dark=new THREE.MeshStandardMaterial({color:0x293c50,metalness:.56,roughness:.4});
    const blue=new THREE.MeshBasicMaterial({color:0x45dfe9});
    const solar=new THREE.MeshStandardMaterial({color:0x174f84,metalness:.34,roughness:.34});
    const core=new THREE.Mesh(new THREE.CylinderGeometry(4.5,4.5,26,12),shell);core.rotation.x=Math.PI/2;node.add(core);
    const bay=new THREE.Mesh(new THREE.RingGeometry(12,15,28),dark);bay.rotation.y=Math.PI/2;node.add(bay);
    for(const side of [-1,1]){
      const truss=new THREE.Mesh(new THREE.BoxGeometry(29,1.4,1.6),shell);truss.position.x=side*16;node.add(truss);
      const panel=new THREE.Mesh(new THREE.BoxGeometry(27,.3,12),solar);panel.position.x=side*29;node.add(panel);
      const beacon=new THREE.Mesh(new THREE.SphereGeometry(1.6,8,8),blue);beacon.position.set(side*16,7,0);node.add(beacon);
    }
    const dock=new THREE.Mesh(new THREE.CylinderGeometry(5,5,7,12),dark);dock.position.z=16;dock.rotation.x=Math.PI/2;node.add(dock);
    node.visible=true;this.system.scene.add(node);
    const data={name,planet,offset:local,node};this.stations.push(data);this.positionStation(data);
  }
  createStations(){
    this.buildStation('ORIÓN',this.system.getBody('Tierra'),new THREE.Vector3(88,40,284));
    this.buildStation('ARES',this.system.getBody('Marte'),new THREE.Vector3(80,35,255));
  }
  positionStation(station){station.node.position.copy(station.planet.mesh.position).add(station.offset);}
  createAsteroids(){
    const geo=new THREE.SphereGeometry(1,8,6);
    const mats=[new THREE.MeshStandardMaterial({color:0x70665c,roughness:.98}),new THREE.MeshStandardMaterial({color:0xa18e79,roughness:.97}),new THREE.MeshStandardMaterial({color:0x4f5662,roughness:1})];
    for(let i=0;i<130;i++){
      const angle=i*2.399963229728653+.73;
      const radius=20305+(i*1799%7200);
      const y=((i*181)%490)-245;
      const rock=new THREE.Mesh(geo,mats[i%3]);
      rock.scale.set(3+(i*7%19),3+(i*3%12),3+(i*11%16));
      rock.position.set(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
      rock.rotation.set(i*.21,i*.46,i*.37);
      this.system.scene.add(rock);this.asteroids.push({mesh:rock,radius:Math.max(rock.scale.x,rock.scale.y,rock.scale.z)});
    }
  }
  createSite(){
    this.sampleGroup=new THREE.Group();this.sampleGroup.visible=false;
    const base=new THREE.Mesh(new THREE.RingGeometry(1.4,2.3,24),new THREE.MeshBasicMaterial({color:0x62eecc,transparent:true,opacity:.72,side:THREE.DoubleSide}));
    base.rotation.x=-Math.PI/2;this.sampleGroup.add(base);
    const shard=new THREE.Mesh(new THREE.ConeGeometry(1.05,3.6,6),new THREE.MeshStandardMaterial({color:0x7af2cf,metalness:.2,roughness:.2}));shard.position.y=2;this.sampleGroup.add(shard);
    this.sampleGroup.add(this.makeGlowSprite('rgba(122,242,207,0.85)','rgba(73,240,198,0.25)',24));
    this.system.scene.add(this.sampleGroup);
  }
  createOrbitCaches(){
    // Cápsulas visibles en la órbita de cada gigante. El jugador debe recogerlas realmente.
    // Se colocan sobre el vector de aproximación inicial y permanecen ancladas al planeta.
    const geo=new THREE.SphereGeometry(6,12,9);
    const cacheColors={Júpiter:0x79e7ff,Saturno:0xbfe8ff,Urano:0x73ffc5,Neptuno:0x86a8ff};
    const ringMat=new THREE.MeshBasicMaterial({color:0xffdd78,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false});
    for(const spec of RESCUE_RESOURCES.filter(x=>x.method==='orbit')){
      const body=this.system.getBody(spec.name);
      const group=new THREE.Group();group.name='Cápsula orbital · '+spec.name;
      const core=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:cacheColors[spec.name]}));group.add(core);
      const ring=new THREE.Mesh(new THREE.RingGeometry(10,13,32),ringMat);ring.rotation.x=.38;ring.rotation.y=.48;group.add(ring);
      const beacon=new THREE.PointLight(0x72ffe0,1.4,130);group.add(beacon);
      group.add(this.makeGlowSprite('rgba(121,231,255,0.85)','rgba(83,216,249,0.25)',54));
      group.visible=false;this.system.scene.add(group);
      this.orbitCaches.push({spec,body,group,ring,anchor:null,offset:body.getNavigationRadius()+8});
    }
  }
  updateOrbitCaches(dt){
    for(const cache of this.orbitCaches){
      const {body,group}=cache;
      if(this.materials.has(body.name)){group.visible=false;continue;}
      const shipDelta=this.ship.group.position.clone().sub(body.mesh.position);
      const proximity=shipDelta.length();
      if(proximity<1400&&!cache.anchor)cache.anchor=shipDelta.lengthSq()>0.00001?shipDelta.normalize():new THREE.Vector3(1,0,0);
      group.visible=!!cache.anchor&&proximity<2100;
      if(!cache.anchor)continue;
      group.position.copy(body.mesh.position).addScaledVector(cache.anchor,cache.offset);
      group.rotation.y+=dt*.48;
      cache.ring.rotation.z+=dt*.9;
      const dist=group.position.distanceTo(this.ship.group.position);
      if(dist<520&&!this.flight.landing&&!this.flight.atmosphereScan&&!this.dockedAt){
        this.prompt=`CÁPSULA ORBITAL: ${cache.spec.material.toUpperCase()} · ${Math.round(dist)} u · ${dist<95?'F RECOGER':'ACÉRCATE PARA RECOGER'}`;
      }
    }
  }
  collectMaterial(name){
    if(name==='Tierra'||!RESCUE_RESOURCES.some(r=>r.name===name)||this.materials.has(name))return false;
    this.materials.add(name);window.SQAudio?.collect(this.ship.group.position);
    const spec=RESCUE_RESOURCES.find(r=>r.name===name);
    this.credits+=175;this.game.missions.score+=175;
    this.notice(`CARGA ASEGURADA: ${spec.material.toUpperCase()} · ${this.materials.size}/7 · +175 CR`);
    this.save();return true;
  }
  deliverToEarth(){
    if(this.game.missions.earthSaved){this.notice('LA TIERRA YA HA SIDO SALVADA');return true;}
    if(this.materials.size<RESCUE_RESOURCES.length){this.notice(`FALTAN ${RESCUE_RESOURCES.length-this.materials.size} RECURSOS PARA SALVAR LA TIERRA`);return false;}
    this.game.missions.earthSaved=true;
    const final=document.getElementById('earthVictory');
    const showVictory=()=>{if(final)final.classList.remove('hidden');this.game.updateBlocked();};
    if(window.SolarQuestCinema)window.SolarQuestCinema.playVictory(showVictory);
    else showVictory();
    this.game.updateBlocked();
    this.notice('¡MISIÓN FINAL! ESTABILIZADOR ACTIVADO: LA TIERRA ESTÁ A SALVO');
    this.save();return true;
  }
  bindControls(){
    const $=id=>document.getElementById(id);
    $('hangarButton').addEventListener('click',()=>this.togglePanel('hangar'));
    $('researchButton').addEventListener('click',()=>this.togglePanel('science'));
    $('upgradeClose').addEventListener('click',()=>this.togglePanel(null));
    $('emergencyButton').addEventListener('click',()=>this.rescue());
    $('saveButton').addEventListener('click',()=>{const ok=this.save();this.notice(ok?'PARTIDA GUARDADA EN ESTE NAVEGADOR':'NO SE PUDO GUARDAR · REVISA ALMACENAMIENTO LOCAL');});
    $('newGameButton').addEventListener('click',()=>{if(confirm('¿Borrar el progreso guardado y comenzar desde cero?')){try{localStorage.removeItem(SQ_SAVE_KEY);localStorage.removeItem(SQ_LEGACY_SAVE_KEY);}catch{}location.reload();}});
    $('dockButton').addEventListener('click',()=>this.interact());
    for(const b of document.querySelectorAll('[data-upgrade]'))b.addEventListener('click',()=>this.purchase(b.dataset.upgrade));
    window.addEventListener('keydown',e=>{
      if(e.repeat||!this.game.started||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return;
      if(e.code==='KeyU') {e.preventDefault();this.togglePanel(this.panelOpen?null:'hangar');return;}
      if(e.code==='KeyK') {e.preventDefault();this.togglePanel(this.panelOpen?null:'science');return;}
      if(e.code==='Escape'&&this.panelOpen){e.preventDefault();this.togglePanel(null);return;}
      if(e.code==='KeyF'&&!this.game.map.opened&&!this.game.helpOpen&&!this.game.isPaused){e.preventDefault();this.interact();}
    });
    window.addEventListener('beforeunload',()=>this.save());
  }
  togglePanel(panel){
    const open=!!panel;
    if(panel==='hangar'&&!this.dockedAt){this.notice('ACÓPLATE A UNA ESTACIÓN CON F PARA ACCEDER AL TALLER');return;}
    this.panelOpen=open;document.getElementById('upgradePanel').classList.toggle('hidden',!open);
    document.getElementById('upgradeTitle').textContent=panel==='science'?'CARGAMENTO PARA SALVAR LA TIERRA':'HANGAR · MEJORAS SQ-01';
    document.getElementById('hangarActions').classList.toggle('hidden',panel!=='hangar');
    document.getElementById('scienceActions').classList.toggle('hidden',panel!=='science');
    this.game.updateBlocked();this.updateUI();
  }
  getNearestStation(){
    let station=null,d=Infinity;for(const s of this.stations){const x=s.node.position.distanceTo(this.ship.group.position);if(x<d){station=s;d=x;}}
    return {station,distance:d};
  }
  interact(){
    if(!this.game.started||this.game.map.opened||this.game.helpOpen||this.game.isPaused||this.panelOpen)return;
    if(this.dockedAt){
      if(this.dockedAt.name==='ORIÓN'&&this.materials.size===RESCUE_RESOURCES.length&&!this.game.missions.earthSaved){this.deliverToEarth();return;}
      this.undock();return;
    }
    const earth=this.system.getBody('Tierra');
    if(this.materials.size===RESCUE_RESOURCES.length&&!this.game.missions.earthSaved&&
       (this.ship.group.position.distanceTo(earth.mesh.position)<earth.radius+380||this.flight.landing?.body===earth&&this.flight.landing.phase==='landed')){this.deliverToEarth();return;}
    for(const cache of this.orbitCaches){
      if(!this.materials.has(cache.body.name)&&cache.group.visible&&
        cache.group.position.distanceTo(this.ship.group.position)<95&&!this.flight.atmosphereScan&&!this.flight.landing){
        this.finishScience(cache.body.name);this.collectMaterial(cache.body.name);return;
      }
    }
    const s=this.getNearestStation();
    if(!this.flight.landing&&!this.flight.atmosphereScan&&s.distance<132){this.dock(s.station);return;}
    if(this.flight.landing?.phase==='landed'){
      const body=this.flight.landing.body;
      if(body.name==='Tierra'){this.notice(this.materials.size===7?'TIERRA LISTA: PULSA F PARA ENTREGAR LA CARGA':'LA TIERRA ES EL DESTINO FINAL: TODAVÍA FALTAN RECURSOS');return;}
      if(this.materials.has(body.name)){this.notice('MATERIAL DE '+body.name.toUpperCase()+' YA RECUPERADO');return;}
      if(this.siteBody===body&&this.sampleGroup.visible&&this.sampleGroup.position.distanceTo(this.ship.group.position)<11){
        this.finishScience(body.name);this.collectMaterial(body.name);this.sampleGroup.visible=false;return;
      }
      this.notice('SIGUE LA BALIZA VERDE Y RECOGE LA MUESTRA CON F');return;
    }
    const r=Math.hypot(this.ship.group.position.x,this.ship.group.position.z);
    if(r>18200&&r<28500){this.finishScience('Cinturón');return;}
    const sunAlt=this.ship.group.position.length()-this.system.sunRadius;
    if(sunAlt>=900&&sunAlt<2600){this.finishScience('Sol');return;}
    this.notice('F: RECOGER MATERIALES, ACOPLAR O INTERACTUAR · M: MAPA DE OBJETIVOS');
  }
  dock(station){
    if(this.flight.landing||this.flight.atmosphereScan){this.notice('DEBES COMPLETAR LA MANIOBRA ANTES DE ACOPLAR');return;}
    this.dockedAt=station;this.flight.cancelAutopilot();this.flight.keys.clear();this.ship.velocity.set(0,0,0);
    this.ship.group.position.copy(station.node.position).add(new THREE.Vector3(0,0,27));
    this.fuel=this.fuelMax;this.shield=this.shieldMax;this.ship.integrity=100;
    if(!this.stationVisited.has(station.name)){this.stationVisited.add(station.name);this.credits+=60;this.game.missions.score+=60;}
    this.game.updateBlocked();this.game.camera.justSwitched=true;
    window.SQAudio?.dockSound();this.notice('ACOPLADO EN '+station.name+' · SISTEMAS REPARADOS · COMBUSTIBLE AL 100 %');if(station.name==='ORIÓN'&&this.materials.size===7)this.deliverToEarth();this.save();this.togglePanel('hangar');
  }
  undock(){
    this.dockedAt=null;if(this.panelOpen){this.togglePanel(null);}this.flight.keys.clear();this.game.updateBlocked();
    this.ship.velocity.set(0,0,0);this.game.camera.justSwitched=true;this.notice('DESACOPLAMIENTO CONFIRMADO · VUELO MANUAL');this.save();
  }
  onRescue(){this.dockedAt=null;this.fuel=Math.max(65,this.fuelMax*.65);this.shield=this.shieldMax*.7;this.panelOpen=false;document.getElementById('upgradePanel').classList.add('hidden');}
  rescue(){
    if(!this.game.started)return;
    this.credits=Math.max(0,this.credits-45);this.flight.resetNearEarth();this.game.camera.justSwitched=true;
    this.fuel=Math.max(this.fuel,65);this.shield=this.shieldMax;
    this.notice('RESCATE DE EMERGENCIA: REGRESO A TIERRA · COSTE 45 CRÉDITOS');this.save();
  }
  takeDamage(amount,source='impacto'){
    if(!(amount>0))return;
    this.lastDamage=this.flight.clock;
    let damage=amount;if(this.shield>0){const absorbed=Math.min(this.shield,damage);this.shield-=absorbed;damage-=absorbed;}
    if(damage>0)this.ship.integrity=Math.max(0,this.ship.integrity-damage);
    if(amount>=18)window.SQAudio?.impact(this.ship.group.position);
    if(this.ship.integrity<=0){this.notice('NAVE INUTILIZADA · RESCATE Y REPARACIÓN DE EMERGENCIA');this.flight.resetNearEarth();this.onRescue();}
  }
  getUpgradeCost(name){const level=name==='engine'?this.engineLevel:name==='tank'?this.tankLevel:name==='shield'?this.shieldLevel:this.paintLevel;return name==='paint'?70:100+level*90;}
  purchase(name){
    if(!this.dockedAt){this.notice('MEJORAS SOLO EN UNA ESTACIÓN ACOPLADA');return;}
    const field={engine:'engineLevel',tank:'tankLevel',shield:'shieldLevel',paint:'paintLevel'}[name];
    if(!field)return;
    const max=name==='paint'?3:3;
    if(this[field]>=max){this.notice('MEJORA YA ESTÁ EN SU NIVEL MÁXIMO');return;}
    const cost=this.getUpgradeCost(name);
    if(this.credits<cost){this.notice(`CRÉDITOS INSUFICIENTES · NECESITAS ${cost}`);return;}
    this.credits-=cost;this[field]++;
    this.applyUpgrades();this.notice('MEJORA INSTALADA · NIVEL '+this[field]);this.save();this.updateUI();
  }
  applyUpgrades(){
    this.engineMultiplier=1+this.engineLevel*.21;
    this.fuelMax=100+this.tankLevel*35;this.shieldMax=100+this.shieldLevel*45;
    this.fuel=Math.min(this.fuel,this.fuelMax);this.shield=Math.min(this.shield,this.shieldMax);
    const paints=[0x889cb1,0x39b6de,0xe9b454,0x83edc6];
    const colorHex=paints[this.paintLevel]||paints[0];
    for(const part of (this.ship.hullParts||[this.ship.model.children[0]])){
      if(part?.material?.color)part.material.color.setHex(colorHex);
    }
  }
  finishScience(name){
    if(this.science.has(name))return false;
    this.science.add(name);const points=name==='Cinturón'||name==='Sol'?150:110;
    this.credits+=points;this.game.missions.score+=points;
    this.notice('INVESTIGACIÓN FINALIZADA: '+name.toUpperCase()+' · +'+points+' CRÉDITOS Y PUNTOS');this.save();return true;
  }
  prepareSample(landing){
    if(!landing||landing.phase!=='landed'||landing.body.name==='Tierra'||this.materials.has(landing.body.name)){
      this.sampleGroup.visible=false;return;
    }
    if(this.siteBody!==landing.body||!this.siteNormal){
      this.siteBody=landing.body;
      const orient=landing.body.orientation();
      const localForward=surfaceTangent(landing.forward,landing.localNormal.clone().applyQuaternion(orient)).applyQuaternion(orient.conjugate());
      const offset=19/Math.max(35,landing.body.radius);
      this.siteNormal=landing.localNormal.clone().addScaledVector(localForward,offset).normalize();
    }
    const body=landing.body,normal=this.siteNormal.clone().applyQuaternion(body.orientation()).normalize();
    const materialColors={Mercurio:0xe9c586,Venus:0xf2bc4e,Marte:0xd26758,Luna:0xc0def2};
    this.sampleGroup.children[1].material.color.setHex(materialColors[body.name]||0x7af2cf);
    const radius=body.getSurfaceRadius(this.siteNormal);
    this.sampleGroup.position.copy(body.mesh.position).addScaledVector(normal,radius+.5);
    const tangent=surfaceTangent(new THREE.Vector3(0,0,-1),normal);
    this.sampleGroup.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(this.sampleGroup.position,this.sampleGroup.position.clone().add(tangent),normal));
    this.sampleGroup.visible=true;
    const delta=this.sampleGroup.position.distanceTo(this.ship.group.position);
    if(delta<12)this.prompt='YACIMIENTO '+(RESCUE_RESOURCES.find(r=>r.name===body.name)?.material||'MINERAL').toUpperCase()+' · F RECOGER';
    else this.prompt=`MUESTRA DE ${body.name.toUpperCase()}: ${Math.round(delta)} u · ACÉRCATE CON WASD`;
  }
  beforeFlight(dt){
    if(this.dockedAt){this.flight.blocked=true;this.ship.velocity.set(0,0,0);}
    this.oldPosition=this.ship.group.position.clone();
  }
  afterFlight(dt){
    for(const station of this.stations)this.positionStation(station);
    if(this.dockedAt){this.ship.group.position.copy(this.dockedAt.node.position).add(new THREE.Vector3(0,0,27));this.ship.velocity.set(0,0,0);}
    for(const a of this.asteroids){a.mesh.rotation.y+=dt*.04;}
    if(!this.dockedAt &&!this.flight.landing&&!this.flight.atmosphereScan){
      const distance=this.oldPosition?this.oldPosition.distanceTo(this.ship.group.position):0;
      const burn=distance*.00057*(this.flight.driveIndex===3?1.55:1)*(.96-this.tankLevel*.07);
      this.fuel=Math.max(0,this.fuel-burn);
      if(this.fuel===0&&this.flight.autopilot){this.flight.cancelAutopilot();this.notice('COMBUSTIBLE AGOTADO · SOS O ESTACIÓN DE RECARGA');}
    }
    if(this.flight.clock-this.lastDamage>8&&this.shield<this.shieldMax)this.shield=Math.min(this.shieldMax,this.shield+dt*.42);
    const landed=this.flight.landing;
    if(landed?.phase==='landed')this.prepareSample(landed);
    else{this.siteBody=null;this.siteNormal=null;this.sampleGroup.visible=false;}
    for(const name of this.flight.atmosphereScans)if(!this.science.has(name))this.finishScience(name);
    this.prompt='';
    if(landed?.phase==='landed')this.prepareSample(landed);
    else if(this.dockedAt)this.prompt='ESTACIÓN '+this.dockedAt.name+' · F DESACOPLAR · U TALLER';
    else{
      const nearby=this.getNearestStation();
      if(nearby.distance<132)this.prompt=`ESTACIÓN ${nearby.station.name} · F PARA ACOPLAR Y RECARGAR`;
      else{const r=Math.hypot(this.ship.group.position.x,this.ship.group.position.z);
        if(r>18200&&r<28500&&!this.science.has('Cinturón'))this.prompt='CINTURÓN DE ASTEROIDES · F PARA ESCANEO CIENTÍFICO';
        else if(this.ship.group.position.length()-this.system.sunRadius>900&&this.ship.group.position.length()-this.system.sunRadius<2600&&!this.science.has('Sol'))this.prompt='REGIÓN SOLAR · F PARA ANALIZAR CORONA';
      }
    }
    this.updateOrbitCaches(dt);
    const earth=this.system.getBody('Tierra');
    if(this.materials.size===7&&!this.game.missions.earthSaved&&
       this.ship.group.position.distanceTo(earth.mesh.position)<earth.radius+380){
      this.prompt='TIERRA · ¡LOS SIETE RECURSOS LISTOS! · F PARA ENTREGAR Y SALVARLA';
    }
    if(this.earthShieldMat){
      const saved=!!this.game.missions.earthSaved;
      this.earthShieldMat.color.setHex(saved?0x55d7ca:0xf65d61);
      this.earthShieldMat.opacity=saved?0.22:0.14;
    }
    // Colisiones con rocas en el cinturón: barrido para evitar atravesarlas a velocidad alta.
    const radius=Math.hypot(this.ship.group.position.x,this.ship.group.position.z);
    if(radius>17700&&radius<29300&&!this.dockedAt&&this.flight.clock-this.lastAsteroidHit>2){
      for(const a of this.asteroids){
        if(segmentSphereHit(this.oldPosition||this.ship.group.position,this.ship.group.position,a.mesh.position,a.radius+3)){
          this.takeDamage(76,'asteroide');this.lastAsteroidHit=this.flight.clock;
          this.notice('IMPACTO DE ASTEROIDE · ESCUDOS Y BLINDAJE AFECTADOS');break;
        }
      }
    }
    // Evento cíclico: tormenta solar, con alerta propia y protección parcial por escudos.
    if(this.flight.clock>=this.nextStorm){this.stormEnd=this.flight.clock+17;this.nextStorm=this.flight.clock+160;this.notice('ALERTA: TORMENTA SOLAR DETECTADA');window.SQAudio?.alert();}
    const storm=this.flight.clock<this.stormEnd&&!this.dockedAt&&!landed;
    document.getElementById('stormOverlay').classList.toggle('active',storm);
    if(storm){this.takeDamage(dt*.75,'radiación');if(this.flight.hazard.level<2)this.flight.hazard={level:2,label:'TORMENTA SOLAR',source:'Espacio',description:'RADIACIÓN IONIZANTE · REFORZAR ESCUDOS'};}
    this.saveElapsed+=dt;
    if(this.saveElapsed>8){this.saveElapsed=0;this.save();}
  }
  updateUI(){
    const $=id=>document.getElementById(id);
    $('fuelValue').textContent=Math.round(this.fuel)+' / '+this.fuelMax;
    $('fuelMeter').style.width=Math.max(0,100*this.fuel/this.fuelMax)+'%';
    $('shieldValue').textContent=Math.round(this.shield)+' / '+this.shieldMax;
    $('shieldMeter').style.width=Math.max(0,100*this.shield/this.shieldMax)+'%';
    $('creditsValue').textContent=String(this.credits);
    $('scienceCount').textContent=this.materials.size+' / '+RESCUE_RESOURCES.length+' RECURSOS';
    $('interactionPrompt').textContent=this.prompt||'F INTERACTUAR · U HANGAR · K INVESTIGACIONES';
    $('cockpitHud').classList.toggle('active',this.game.started&&this.game.camera.mode===1);
    $('cockpitFuel').textContent=Math.round(this.fuel)+'%';
    $('cockpitShield').textContent=Math.round(this.shield)+'%';
    $('cockpitSpeed').textContent=Math.round(this.ship.velocity.length())+' u/s';
    $('dockButton').textContent=this.dockedAt?'F · DESACOPLAR':'F · INTERACTUAR';
    $('hangarButton').textContent=this.dockedAt?'⚙ TALLER · U':'⚙ TALLER · U';
    for(const name of ['engine','tank','shield','paint']){
      const b=$('upg-'+name),lv=this[name+'Level'];
      b.disabled=!this.dockedAt||lv>=3||this.credits<this.getUpgradeCost(name);
      b.textContent=lv>=3?'COMPLETADO · NIVEL 3':`NIVEL ${lv+1} · ${this.getUpgradeCost(name)} CR`;
    }
    $('upgradeCredits').textContent=this.credits+' CRÉDITOS';
    if(this.panelOpen){$('scienceList').replaceChildren();
    for(const spec of RESCUE_RESOURCES){
      const done=this.materials.has(spec.name);
      const el=document.createElement('div');el.className='science-row'+(done?' done':'');
      const strong=document.createElement('strong');strong.textContent=(done?'✓ ':'○ ')+spec.name+' — '+spec.material;
      const span=document.createElement('span');span.textContent=spec.description;
      el.append(strong,span);$('scienceList').appendChild(el);
    }
    if(this.materials.size===7){const result=document.createElement('div');result.className='science-row done';result.textContent=this.game.missions.earthSaved?'✓ TIERRA SALVADA — CAMPAÑA COMPLETADA':'¡TODOS LOS RECURSOS! REGRESA A LA TIERRA Y PULSA F';$('scienceList').appendChild(result);}
    }
  }
  save(){
    try{
      const m=this.game.missions,loc=this.ship.group.position;
      const payload={version:6,stamp:Date.now(),fuel:this.fuel,shield:this.shield,integrity:this.ship.integrity,
        credits:this.credits,engineLevel:this.engineLevel,tankLevel:this.tankLevel,shieldLevel:this.shieldLevel,paintLevel:this.paintLevel,
        science:[...this.science],materials:[...this.materials],earthSaved:m.earthSaved,stationVisited:[...this.stationVisited],
        mission:{visited:[...m.visited],index:m.index,score:m.score,completed:m.completed,travelled:this.ship.travelled,lunarLanding:m.lunarLanding},
        position:[loc.x,loc.y,loc.z],target:this.flight.target?.name||null};
      localStorage.setItem(SQ_SAVE_KEY,JSON.stringify(payload));
      const saved=document.getElementById('saveStatus');if(saved)saved.textContent='GUARDADO AUTOMÁTICO ACTIVADO';
      return true;
    }catch(e){
      const el=document.getElementById('saveStatus');if(el)el.textContent='GUARDADO LOCAL NO DISPONIBLE';return false;
    }
  }
  load(){
    try{
      const raw=localStorage.getItem(SQ_SAVE_KEY)||localStorage.getItem(SQ_LEGACY_SAVE_KEY);if(!raw)return;
      const data=JSON.parse(raw);if(data.version!==6&&data.version!==3)return;
      const legacy=data.version===3;
      const num=(v,lo,hi,def)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):def;
      for(const f of ['engineLevel','tankLevel','shieldLevel','paintLevel'])this[f]=num(data[f],0,3,0);
      this.applyUpgrades();
      this.fuel=num(data.fuel,0,this.fuelMax,100);this.shield=num(data.shield,0,this.shieldMax,100);
      this.ship.integrity=num(data.integrity,5,100,100);this.credits=num(data.credits,0,1000000,80);
      const valid=new Set(SCIENCE_TARGETS.map(s=>s[0]));
      this.science=new Set((Array.isArray(data.science)?data.science:[]).filter(v=>valid.has(v)));
      const validMaterials=new Set(RESCUE_RESOURCES.map(r=>r.name));
      this.materials=new Set(!legacy&&Array.isArray(data.materials)?data.materials.filter(v=>validMaterials.has(v)):[]);
      this.game.missions.materials=this.materials;this.game.missions.earthSaved=!legacy&&!!data.earthSaved&&this.materials.size===7;
      this.stationVisited=new Set((Array.isArray(data.stationVisited)?data.stationVisited:[]).filter(v=>['ORIÓN','ARES'].includes(v)));
      if(data.mission){const m=this.game.missions;
        m.visited=new Set((Array.isArray(data.mission.visited)?data.mission.visited:[]).filter(v=>PLANET_DATA.some(p=>p.name===v)));
        m.index=legacy?0:num(data.mission.index,0,MISSION_DEFINITIONS.length,0);m.score=num(data.mission.score,0,10000000,0);
        m.completed=!legacy&&Array.isArray(data.mission.completed)?data.mission.completed.slice(0,8):[];
        m.lunarLanding=!!data.mission.lunarLanding;this.ship.travelled=num(data.mission.travelled,0,1000000000,0);
      }
      if(Array.isArray(data.position)&&data.position.length===3&&data.position.every(v=>Number.isFinite(v)&&Math.abs(v)<120000)){
        const pos=new THREE.Vector3(...data.position);
        // No restaurar posiciones dentro del Sol ni dentro de cuerpos sólidos.
        const unsafe=pos.length()<this.system.sunRadius+45||this.system.getNavigableBodies().some(b=>pos.distanceTo(b.mesh.position)<b.getCollisionRadius()+5);
        if(!unsafe)this.ship.setPosition(pos);
      }
      if(data.target){const t=this.system.getBody(data.target);if(t)this.flight.setDestination(t);}
      this.notice('PROGRESO DE EXPEDICIÓN RESTAURADO');
    }catch(e){console.warn('No fue posible restaurar una partida:',e);}
  }
}



/* === COMBATE ESTELAR: OVNIS, METEORITOS, ARMAMENTO Y DAÑOS === */
class SpaceCombat {
  constructor(game){
    this.game=game;this.scene=game.scene.scene;this.enemies=[];this.meteors=[];this.shots=[];
    this.bursts=[];this.elapsed=0;this.fireCooldown=0;this.enemyTimer=4;this.meteorTimer=5;
    this.wave=0;this.waveCountdown=4;this.waveSpawnQueue=0;this.waveSpawnTimer=0;
    this.kills=0;this.rocksDestroyed=0;this.firing=false;this.lastPlayerHit=-100;this.muzzleIndex=0;
    this.bulletGeo=new THREE.SphereGeometry(1,8,6);
    this.fragmentGeo=new THREE.SphereGeometry(1,6,5);
    this.bulletMaterial=new THREE.MeshBasicMaterial({color:0x76eaff});
    this.foeMaterial=new THREE.MeshStandardMaterial({color:0x9a8dc2,metalness:.55,roughness:.3});
    this.foeDome=new THREE.MeshBasicMaterial({color:0xb356e7});
    this.foeGlow=new THREE.MeshBasicMaterial({color:0xff3e82});
    this.meteorMaterial=new THREE.MeshStandardMaterial({color:0x967c6c,roughness:1});
    this.explosionColors=[new THREE.MeshBasicMaterial({color:0xffd675}),new THREE.MeshBasicMaterial({color:0xff653d}),new THREE.MeshBasicMaterial({color:0xfff4df}),new THREE.MeshBasicMaterial({color:0xaacbff})];
    this.bulletSpeed=2200;
    this.installCannons();this.bindControls();
  }
  get active(){return this.game.started&&!this.game.isPaused&&!this.game.flight.blocked&&!this.game.flight.landing&&!this.game.flight.atmosphereScan;}
  installCannons(){
    const model=this.game.ship.model;
    const barrel=new THREE.MeshStandardMaterial({color:0x526a85,metalness:.87,roughness:.28});
    const ring=new THREE.MeshBasicMaterial({color:0x66eafa});
    // Pareja de cañones montados sobre las alas, delante de la cabina.
    for(const side of [-1,1]){
      const mount=new THREE.Mesh(new THREE.BoxGeometry(1.6,.85,3.5),barrel);
      mount.position.set(side*4,.04,-3.9);model.add(mount);
      const tube=new THREE.Mesh(new THREE.CylinderGeometry(.43,.5,4.8,10),barrel);
      tube.rotation.x=Math.PI/2;tube.position.set(side*4,.1,-6.55);model.add(tube);
      const nozzle=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,.36,12),ring);
      nozzle.rotation.x=Math.PI/2;tube.position.set(side*4,.1,-9);model.add(nozzle);
    }
  }
  bindControls(){
    const canvas=this.game.scene.renderer.domElement;
    canvas.addEventListener('mousedown',event=>{if(event.button===0&&this.active){this.firing=true;this.shoot();}});
    window.addEventListener('mouseup',event=>{if(event.button===0)this.firing=false;});
    window.addEventListener('blur',()=>{this.firing=false;});
    window.addEventListener('keydown',event=>{if(event.code==='KeyJ'&&!event.repeat&&this.active){this.firing=true;this.shoot();}});
    window.addEventListener('keyup',event=>{if(event.code==='KeyJ')this.firing=false;});
    const btn=document.getElementById('shootButton');
    if(btn){btn.addEventListener('pointerdown',e=>{e.preventDefault();if(this.active){this.firing=true;this.shoot();}});
      for(const ev of ['pointerup','pointercancel','pointerleave'])btn.addEventListener(ev,()=>{this.firing=false;});}
  }
  randomDir(){return new THREE.Vector3(Math.random()*2-1,Math.random()*2-1,Math.random()*2-1).normalize();}
  forward(){return new THREE.Vector3(0,0,-1).applyQuaternion(this.game.ship.group.quaternion).normalize();}
  safeSpawn(point,clearance=45){
    if(point.length()<this.game.system.sunRadius+clearance)return false;
    for(const body of this.game.system.getNavigableBodies())if(point.distanceTo(body.mesh.position)<body.radius+clearance)return false;
    return true;
  }
  makeUfo(){
    const node=new THREE.Group();
    const saucer=new THREE.Mesh(new THREE.SphereGeometry(13,20,9),this.foeMaterial);saucer.scale.set(1,.24,1);node.add(saucer);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(5.6,16,10),this.foeDome);dome.scale.y=.67;dome.position.y=2.4;node.add(dome);
    const hull=new THREE.Mesh(new THREE.CylinderGeometry(4.5,5.5,2.5,12),this.foeMaterial);hull.position.y=-1.3;node.add(hull);
    for(let j=0;j<8;j++){const a=j*Math.PI/4,light=new THREE.Mesh(new THREE.SphereGeometry(.9,8,6),this.foeGlow);light.position.set(Math.cos(a)*10.6,-.7,Math.sin(a)*10.6);node.add(light);}
    // Doble cañón extraterrestre con bocas luminosas.
    for(const x of [-5.8,5.8]){
      const mount=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.4,5),this.foeMaterial);mount.position.set(x,-1.6,-6);node.add(mount);
      const tube=new THREE.Mesh(new THREE.CylinderGeometry(.8,.9,6.2,10),this.foeMaterial);tube.rotation.x=Math.PI/2;tube.position.set(x,-1.6,-9);node.add(tube);
      const muzzle=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,.6,10),this.foeGlow);muzzle.rotation.x=Math.PI/2;muzzle.position.set(x,-1.6,-12.25);node.add(muzzle);
    }
    node.name='OVNI HOSTIL';this.scene.add(node);
    return {mesh:node,hp:6+Math.min(6,Math.max(0,Math.floor((this.wave-1)/2))),maxHp:6+Math.min(6,Math.max(0,Math.floor((this.wave-1)/2))),active:true,
      fire:2+Math.random()*2,speed:47+Math.random()*39,orbit:Math.random()*Math.PI*2,barrel:0};
  }
  startWave(){
    if(!this.active)return;
    if(this.enemies.filter(e=>e.active).length>11){this.waveCountdown=9;return;}
    this.wave++;window.SQAudio?.alert();
    this.waveSpawnQueue=5+(this.wave%2); // oleadas alternas de cinco y seis
    this.waveSpawnTimer=0;this.waveCountdown=32;
    this.game.toast(`⚠ OLEADA ${this.wave} · ${this.waveSpawnQueue} OVNIS HOSTILES ENTRANTES`);
  }
  spawnUfo(){
    if(this.enemies.filter(e=>e.active).length>=13)return false;
    const ship=this.game.ship.group.position;
    for(let i=0;i<20;i++){
      // Aparición visible a distancia intermedia, no encima de la nave.
      const direction=this.forward().multiplyScalar(.75).addScaledVector(this.randomDir(),.65).normalize();
      const point=ship.clone().addScaledVector(direction,470+Math.random()*390);
      if(!this.safeSpawn(point,65))continue;
      const foe=this.makeUfo();foe.mesh.position.copy(point);this.enemies.push(foe);return true;
    }
    return false;
  }
  makeMeteor(){
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,11,9),this.meteorMaterial);
    const radius=10+Math.random()*15;mesh.scale.set(radius,radius*(.77+Math.random()*.4),radius*(.72+Math.random()*.5));
    mesh.name='METEORITO EN TRAYECTORIA';this.scene.add(mesh);
    // Núcleo visible desde lejos, con estela de partículas rocosas.
    const tail=[];
    for(let i=0;i<3;i++){
      const shard=new THREE.Mesh(this.fragmentGeo,new THREE.MeshBasicMaterial({color:i%2?0xffa263:0xf7cf91,transparent:true,opacity:.46}));
      shard.scale.setScalar(radius*(.16+i*.05));this.scene.add(shard);tail.push(shard);
    }
    return {mesh,tail,radius,active:true,hp:4,velocity:new THREE.Vector3(),age:0};
  }
  spawnMeteor(){
    if(this.meteors.filter(r=>r.active).length>=11)return false;
    const ship=this.game.ship.group.position;
    for(let i=0;i<20;i++){
      // Se generan a 900-1400 unidades y tardan en aproximarse: sin apariciones repentinas.
      const direction=this.forward().multiplyScalar(.7).addScaledVector(this.randomDir(),.8).normalize();
      const start=ship.clone().addScaledVector(direction,900+Math.random()*500);
      if(!this.safeSpawn(start,100))continue;
      const rock=this.makeMeteor();rock.mesh.position.copy(start);
      const aim=ship.clone().addScaledVector(this.game.ship.velocity,.24).sub(start).normalize();
      rock.velocity.copy(aim).multiplyScalar(105+Math.random()*78);this.meteors.push(rock);
      this.game.toast('☄ RADAR · METEORITOS DETECTADOS A LARGA DISTANCIA');return true;
    }
    return false;
  }
  // El centro de la mira determina el punto de impacto. El disparo parte
  // físicamente de cada cañón y converge con la línea de visión de la cámara.
  aimPoint(origin){
    const camera=this.game.scene.camera;
    const eye=camera.position.clone();
    const sight=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion).normalize();
    let nearest=3600;
    // Si la mira cubre un objetivo, apuntar al punto exacto de la intersección,
    // no a la dirección del fuselaje (que difiere por paralaje y suavizado).
    for(const target of [...this.enemies,...this.meteors]){
      if(!target.active)continue;
      const relative=target.mesh.position.clone().sub(eye);
      const t=relative.dot(sight);
      if(t<2||t>nearest)continue;
      const radius=(target.radius||14)*1.06;
      const dist2=relative.lengthSq()-t*t;
      if(dist2>radius*radius)continue;
      const entry=t-Math.sqrt(Math.max(0,radius*radius-dist2));
      if(entry>1&&entry<nearest)nearest=entry;
    }
    return eye.addScaledVector(sight,nearest);
  }
  shoot(){
    if(!this.active||this.fireCooldown>0||this.shots.length>=95)return false;
    this.fireCooldown=.12;
    const ship=this.game.ship;
    const side=(this.muzzleIndex++%2===0)?-1:1;
    // Los cañones están montados en las alas a escala 0.12.
    const local=new THREE.Vector3(side*4.85*.12,-0.35*.12,-5.5*.12);
    const origin=local.applyQuaternion(ship.group.quaternion).add(ship.group.position);
    const aim=this.aimPoint(origin);
    const dir=aim.sub(origin).normalize();
    const mesh=new THREE.Mesh(this.bulletGeo,this.bulletMaterial);
    mesh.scale.set(.64,.64,3.0);mesh.position.copy(origin);
    // Alinear el proyectil con su trayectoria, no con el eje fijo de la nave.
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(origin,origin.clone().add(dir),new THREE.Vector3(0,1,0)));
    mesh.name='LÁSER DEL CAÑÓN';this.scene.add(mesh);
    this.shots.push({mesh,velocity:dir.multiplyScalar(this.bulletSpeed),ttl:2.0});
    // Sin fogonazo sobre el fuselaje: el láser ya sale del cañón visible.
    window.SQAudio?.shot();
    return true;
  }

  muzzleFlash(point,color,size){
    const mesh=new THREE.Mesh(this.fragmentGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));
    mesh.scale.setScalar(size);mesh.position.copy(point);this.scene.add(mesh);
    this.bursts.push({parts:[{mesh,velocity:new THREE.Vector3()}],age:0,life:.13});
  }
  explode(position,kind='ufo',size=12){
    window.SQAudio?.explosion(kind==='rock',position);
    const parts=[];const orange=kind==='rock';
    for(let i=0;i<19;i++){
      const mesh=new THREE.Mesh(this.fragmentGeo,this.explosionColors[(i+(orange?1:0))%this.explosionColors.length]);
      mesh.position.copy(position);mesh.scale.setScalar(size*(.09+Math.random()*.16));this.scene.add(mesh);
      const velocity=this.randomDir().multiplyScalar(size*(1+Math.random()*3.8));
      parts.push({mesh,velocity});
    }
    const core=new THREE.Mesh(this.fragmentGeo,new THREE.MeshBasicMaterial({color:orange?0xffb347:0xfff0b1,transparent:true,opacity:.76}));
    core.position.copy(position);core.scale.setScalar(size*.24);this.scene.add(core);
    parts.push({mesh:core,velocity:new THREE.Vector3(),core:true});
    this.bursts.push({parts,age:0,life:.92});
  }
  updateBursts(dt){
    for(const burst of this.bursts){
      burst.age+=dt;const fade=1-burst.age/burst.life;
      for(const part of burst.parts){
        part.mesh.position.addScaledVector(part.velocity,dt);
        if(part.core)part.mesh.scale.setScalar(Math.max(.01,(.24+burst.age*1.6)*6*fade));
        else part.mesh.scale.multiplyScalar(1+dt*.5);
        if(part.mesh.material.transparent)part.mesh.material.opacity=Math.max(0,fade);
      }
      if(burst.age>=burst.life)for(const part of burst.parts)this.detach(part.mesh);
    }
    this.bursts=this.bursts.filter(b=>b.age<b.life);
  }
  remove(entry){entry.active=false;entry.mesh.visible=false;this.detach(entry.mesh);
    if(entry.tail){for(const t of entry.tail)this.detach(t);entry.tail=[];}}
  detach(mesh){const parent=mesh.parent;if(parent){const i=parent.children.indexOf(mesh);if(i>=0)parent.children.splice(i,1);mesh.parent=null;}}
  hitShip(amount,description){
    if(this.elapsed-this.lastPlayerHit<.45)return;
    this.lastPlayerHit=this.elapsed;window.SQAudio?.impact(this.game.ship.group.position);this.game.expansion.takeDamage(amount,description);
    this.game.toast('⚠ IMPACTO · '+description.toUpperCase()+' · ESCUDOS Y CASCO EN PELIGRO');
  }
  update(dt){
    if(!this.game.started||this.game.isPaused)return;
    this.elapsed+=dt;this.fireCooldown=Math.max(0,this.fireCooldown-dt);
    this.updateBursts(dt);
    if(!this.active){this.firing=false;return;}
    if(this.firing&&this.fireCooldown===0)this.shoot();
    this.waveCountdown-=dt;this.meteorTimer-=dt;
    if(this.waveCountdown<=0&&this.waveSpawnQueue===0)this.startWave();
    if(this.waveSpawnQueue>0){
      this.waveSpawnTimer-=dt;
      if(this.waveSpawnTimer<=0){
        if(this.spawnUfo())this.waveSpawnQueue--;
        this.waveSpawnTimer=1.1;
      }
    }
    if(this.meteorTimer<=0){this.spawnMeteor();this.meteorTimer=8+Math.random()*7;}
    const shipPos=this.game.ship.group.position,shipVel=this.game.ship.velocity;
    for(const enemy of this.enemies){if(!enemy.active)continue;
      const last=enemy.mesh.position.clone();
      const target=shipPos.clone().addScaledVector(shipVel,.08);const toward=target.sub(enemy.mesh.position);
      const distance=toward.length();
      if(distance>4800){this.remove(enemy);continue;}
      if(distance>45)enemy.mesh.position.addScaledVector(toward.normalize(),Math.min(distance-43,enemy.speed*dt));
      enemy.orbit+=dt*1.3;enemy.mesh.position.y+=Math.sin(enemy.orbit)*dt*.9;
      enemy.mesh.rotation.y=Math.atan2(shipPos.x-enemy.mesh.position.x,-(shipPos.z-enemy.mesh.position.z));
      if(segmentSphereHit(last,enemy.mesh.position,shipPos,7)||segmentSphereHit(this.game.expansion.oldPosition||shipPos,shipPos,enemy.mesh.position,12)){
        this.hitShip(74,'EMBESTIDA DE OVNI');this.explode(enemy.mesh.position.clone(),'ufo',13);this.remove(enemy);continue;
      }
      enemy.fire-=dt;
      if(enemy.fire<=0&&distance<590){enemy.fire=1.9+Math.random()*1.8;this.fireEnemy(enemy);}
    }
    for(const rock of this.meteors){if(!rock.active)continue;
      const last=rock.mesh.position.clone();rock.mesh.position.addScaledVector(rock.velocity,dt);
      rock.mesh.rotation.x+=dt*.8;rock.mesh.rotation.y+=dt*.4;rock.age+=dt;
      for(let k=0;k<rock.tail.length;k++){
        rock.tail[k].position.copy(rock.mesh.position).addScaledVector(rock.velocity,-(.22+k*.14));
        rock.tail[k].scale.setScalar(rock.radius*(.19+k*.08));
      }
      if(segmentSphereHit(last,rock.mesh.position,shipPos,rock.radius+3)||segmentSphereHit(this.game.expansion.oldPosition||shipPos,shipPos,rock.mesh.position,rock.radius+3)){
        this.hitShip(115,'COLISIÓN CON METEORITO');this.explode(rock.mesh.position.clone(),'rock',rock.radius);this.remove(rock);continue;
      }
      if(rock.age>24||rock.mesh.position.distanceTo(shipPos)>4500)this.remove(rock);
    }
    for(const bullet of this.shots){
      if(bullet.dead)continue;
      const from=bullet.mesh.position.clone();bullet.mesh.position.addScaledVector(bullet.velocity,dt);bullet.ttl-=dt;
      if(bullet.enemyShot){
        if(segmentSphereHit(from,bullet.mesh.position,shipPos,4)||segmentSphereHit(this.game.expansion.oldPosition||shipPos,shipPos,bullet.mesh.position,4)){
          this.hitShip(27,'DISPARO EXTRATERRESTRE');bullet.dead=true;this.muzzleFlash(shipPos.clone(),0xff6a4a,3);
        }
      }else{
        for(const target of [...this.enemies,...this.meteors]){
          if(!target.active)continue;
          if(segmentSphereHit(from,bullet.mesh.position,target.mesh.position,target.radius||14)){
            target.hp--;bullet.dead=true;
            this.muzzleFlash(bullet.mesh.position.clone(),0xffdd89,2.8);
            if(target.hp<=0){
              const isUfo=target.radius===undefined;
              this.explode(target.mesh.position.clone(),isUfo?'ufo':'rock',isUfo?16:target.radius);
              this.remove(target);
              if(isUfo)this.kills++;else this.rocksDestroyed++;
              this.game.expansion.credits+=isUfo?35:12;this.game.missions.score+=isUfo?35:12;
              this.game.toast(isUfo?'💥 OVNI DESTRUIDO · +35 CRÉDITOS':'💥 METEORITO DESINTEGRADO · +12 CRÉDITOS');
            }
            break;
          }
        }
      }
      if(bullet.ttl<=0)bullet.dead=true;
    }
    for(const bullet of this.shots)if(bullet.dead)this.detach(bullet.mesh);
    this.shots=this.shots.filter(s=>!s.dead);
    this.enemies=this.enemies.filter(e=>e.active);
    this.meteors=this.meteors.filter(r=>r.active);
    const n=id=>document.getElementById(id);
    n('combatEnemies').textContent=this.enemies.length;
    n('combatKills').textContent=this.kills;
    n('combatMeteorites').textContent=this.meteors.length;
    n('combatAsteroids').textContent=this.rocksDestroyed;
    const waveLabel=n('combatWave');if(waveLabel)waveLabel.textContent=`OLEADA ${this.wave} · ${this.waveSpawnQueue>0?'REFUERZOS ENTRANDO':Math.max(0,Math.ceil(this.waveCountdown))+' s'}`;
  }
  fireEnemy(foe){
    if(this.shots.length>=95)return;
    const muzzleX=(foe.barrel++%2===0)?-5.8:5.8;
    const yaw=foe.mesh.rotation.y;
    const origin=new THREE.Vector3(muzzleX*Math.cos(yaw)-12.6*Math.sin(yaw),-1.6,-muzzleX*Math.sin(yaw)-12.6*Math.cos(yaw)).add(foe.mesh.position);
    const dir=this.game.ship.group.position.clone().sub(origin).normalize();
    // Los cañones del OVNI giran visualmente hacia el objetivo al atacar.
    const mesh=new THREE.Mesh(this.bulletGeo,new THREE.MeshBasicMaterial({color:0xff558d}));
    mesh.scale.set(.9,.9,3.4);mesh.position.copy(origin);
    this.scene.add(mesh);this.shots.push({mesh,velocity:dir.multiplyScalar(205),ttl:4.0,enemyShot:true});
    this.muzzleFlash(origin,0xff448b,2.2);window.SQAudio?.enemyShot(origin);
  }
}

class GameManager{
  constructor(scene,system,ship,flight,camera){
    Object.assign(this,{scene,system,ship,flight,camera});
    this.started=false;this.isPaused=false;this.helpOpen=false;this.orbitsVisible=true;
    this.missions=new MissionManager(text=>this.toast(text));
    this.map=new NavigationMap(this);
    this.toastTimeout=null;this.hudElapsed=0;this.fpsFrames=0;this.fpsTime=0;
    this.dom={
      welcome:document.getElementById('welcome'),topbar:document.getElementById('topbar'),
      left:document.getElementById('leftHud'),right:document.getElementById('rightHud'),
      footer:document.getElementById('footerHud'),center:document.getElementById('centerNav'),
      speed:document.getElementById('speedValue'),speedMeter:document.getElementById('speedMeter'),
      drive:document.getElementById('driveLabel'),target:document.getElementById('targetValue'),
      distance:document.getElementById('distanceValue'),nearest:document.getElementById('nearestValue'),
      autopilot:document.getElementById('autopilotValue'),state:document.getElementById('flightState'),
      missionTitle:document.getElementById('missionTitle'),missionDescription:document.getElementById('missionDescription'),
      missionBar:document.getElementById('missionBar'),missionProgress:document.getElementById('missionProgress'),
      score:document.getElementById('scoreValue'),visited:document.getElementById('visitedPlanets'),
      toast:document.getElementById('eventToast'),camera:document.getElementById('footerCamera'),
      pointer:document.getElementById('targetPointer'),pointerText:document.getElementById('pointerText'),fps:document.getElementById('fpsValue'),
      altitude:document.getElementById('altitudeValue'),landing:document.getElementById('landingStatus'),landButton:document.getElementById('landingButton'),
      integrity:document.getElementById('integrityValue'),integrityMeter:document.getElementById('integrityMeter'),
      danger:document.getElementById('dangerBanner'),dangerTitle:document.getElementById('dangerTitle'),dangerText:document.getElementById('dangerText')
    };
    this.expansion=new ExpansionSystems(this);
    this.combat=new SpaceCombat(this);
    this.bindUI();this.updateHUD();
    const ready=document.getElementById('loadingStatus');ready.textContent='SISTEMA LISTO · 8 PLANETAS + LUNA';
    document.getElementById('startButton').disabled=false;
    document.getElementById('startButton').addEventListener('click',()=>this.start());
    document.getElementById('earthVictoryClose')?.addEventListener('click',()=>{document.getElementById('earthVictory').classList.add('hidden');this.updateBlocked();});
  }
  start(){
    if(this.started)return;
    this.beginExpedition();
  }
  beginExpedition(){
    if(this.started)return;
    window.SQAudio?.wake();this.started=true;this.flight.enabled=true;
    this.dom.welcome.classList.add('hidden');
    for(const id of ['topbar','left','right','footer','center'])this.dom[id].classList.remove('hidden');
    document.getElementById('survivalHud').classList.remove('hidden');
    document.getElementById('combatHud').classList.remove('hidden');
    this.camera.justSwitched=true;this.updateHUD();
    this.toast('¡LA TIERRA TE NECESITA! RECOGE SIETE MATERIALES EN OTROS PLANETAS. M: MAPA, F: RECOGER.');
  }
  toast(message){
    const el=this.dom.toast;el.textContent=message;el.classList.remove('hidden');
    if(this.toastTimeout)clearTimeout(this.toastTimeout);
    this.toastTimeout=setTimeout(()=>el.classList.add('hidden'),3200);
    window.SQAudio?.toastNotice(message);
  }
  bindUI(){
    document.getElementById('mapButton').addEventListener('click',()=>this.map.toggle());
    document.getElementById('helpButton').addEventListener('click',()=>this.toggleHelp());
    document.getElementById('helpClose').addEventListener('click',()=>this.toggleHelp(false));
    document.getElementById('helpCloseSecondary').addEventListener('click',()=>this.toggleHelp(false));
    document.getElementById('resumeButton').addEventListener('click',()=>this.togglePause(false));
    document.getElementById('autopilotButton').addEventListener('click',()=>{this.flight.toggleAutopilot();this.updateHUD();});
    document.getElementById('landingButton').addEventListener('click',()=>{this.flight.toggleLanding();this.updateHUD();});
    document.querySelectorAll('#flightModeButtons button').forEach(btn=>{
      btn.addEventListener('click',()=>this.setMode(Number(btn.dataset.mode)));
    });
    window.addEventListener('keydown',e=>{
      if(e.repeat||!this.started)return;
      if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return;
      const key=e.code;
      if(key==='Escape'){
        if(this.map.opened){this.map.close();return;}
        if(this.helpOpen){this.toggleHelp(false);return;}
        if(this.isPaused){this.togglePause(false);return;}
      }
      if(key==='KeyM'&&!this.helpOpen&&!this.isPaused){this.map.toggle();return;}
      if(key==='KeyH'&&!this.map.opened&&!this.isPaused){this.toggleHelp();return;}
      if(key==='KeyP'&&!this.map.opened&&!this.helpOpen){this.togglePause();return;}
      if(this.map.opened||this.helpOpen||this.isPaused)return;
      if(key.startsWith('Digit')&&/^Digit[1-4]$/.test(key))this.setMode(Number(key.slice(-1))-1);
      else if(key==='KeyG'){this.flight.toggleAutopilot();this.updateHUD();}
      else if(key==='KeyL'){this.flight.toggleLanding();this.camera.justSwitched=true;this.updateHUD();}
      else if(key==='KeyC'){this.camera.cycle();this.dom.camera.textContent='◉ '+CAMERA_NAMES[this.camera.mode];}
      else if(key==='KeyO'){
        this.orbitsVisible=!this.orbitsVisible;this.system.setOrbitVisibility(this.orbitsVisible);
        this.toast(`ÓRBITAS ${this.orbitsVisible?'VISIBLES':'OCULTAS'}`);
      }else if(key==='KeyR'){this.expansion.rescue();this.camera.justSwitched=true;}
    });
  }
  setMode(index){
    window.SQAudio?.ui();
    this.flight.setDrive(index);
    document.querySelectorAll('#flightModeButtons button').forEach(b=>b.classList.toggle('active',Number(b.dataset.mode)===this.flight.driveIndex));
    this.toast('PROPULSIÓN: '+FLIGHT_MODES[this.flight.driveIndex].label);
    this.updateHUD();
  }
  updateBlocked(){
    this.flight.blocked=this.map.opened||this.helpOpen||this.isPaused||!!this.expansion?.dockedAt||!!this.expansion?.panelOpen||!!window.SolarQuestCinema?.isPlaying()||!document.getElementById('earthVictory').classList.contains('hidden');
    if(this.flight.blocked)this.flight.keys.clear();
    if(this.flight.blocked&&document.pointerLockElement)document.exitPointerLock?.();
  }
  toggleHelp(value){
    this.helpOpen=value===undefined?!this.helpOpen:!!value;
    document.getElementById('helpPanel').classList.toggle('hidden',!this.helpOpen);
    this.updateBlocked();
  }
  togglePause(value){
    this.isPaused=value===undefined?!this.isPaused:!!value;
    document.getElementById('pausePanel').classList.toggle('hidden',!this.isPaused);
    this.updateBlocked();this.updateHUD();
  }
  updateHUD(){
    const speed=this.ship.velocity.length(),mode=FLIGHT_MODES[this.flight.driveIndex];
    this.dom.speed.textContent=Math.round(speed).toLocaleString('es-PE');
    this.dom.speedMeter.style.width=Math.min(100,100*speed/mode.speed).toFixed(1)+'%';
    const integrity=Math.round(this.ship.integrity);
    this.dom.integrity.textContent=integrity+'%';
    this.dom.integrityMeter.style.width=integrity+'%';
    this.dom.integrityMeter.style.background=integrity>60?'#4de8b9':integrity>30?'#ffc767':'#ff5d69';
    const hazard=this.flight.hazard;
    this.dom.danger.classList.toggle('hidden',hazard.level===0);
    this.dom.danger.classList.toggle('danger-critical',hazard.level===3);
    this.dom.dangerTitle.textContent=hazard.label+' · '+(hazard.source||'ENTORNO');
    this.dom.dangerText.textContent=hazard.description;
    this.dom.drive.textContent=mode.label;
    this.dom.target.textContent=this.flight.target?.name.toUpperCase()||'SIN DESTINO';
    const distance=this.flight.target?this.ship.group.position.distanceTo(this.flight.target.mesh.position):null;
    this.dom.distance.textContent=distance===null?'—':Math.round(distance).toLocaleString('es-PE')+' u';
    const nearest=this.system.getNearest(this.ship.group.position).body;
    this.dom.nearest.textContent=nearest?.name.toUpperCase()||'—';
    this.dom.autopilot.textContent=this.flight.autopilot?'ACTIVADO':'DESACTIVADO';
    document.getElementById('autopilotButton').innerHTML=this.flight.autopilot?'DESACTIVAR PILOTO <kbd>G</kbd>':'ACTIVAR PILOTO <kbd>G</kbd>';
    const landing=this.flight.landing,scan=this.flight.atmosphereScan;
    const candidate=this.flight.getLandingCandidate();
    const near=this.system.getNearest(this.ship.group.position);
    this.dom.altitude.textContent=Math.round(Math.max(0,landing?landing.altitude:near.distance)).toLocaleString('es-PE')+' u';
    if(landing){
      const p=landing.phase;
      this.dom.landing.textContent=(p==='descent'?'DESCENSO SOBRE ':p==='landed'?'EN SUPERFICIE DE ':'DESPEGANDO DE ')+landing.body.name.toUpperCase();
      this.dom.landButton.disabled=p!=='landed';
      this.dom.landButton.innerHTML=p==='landed'?'DESPEGAR <kbd>L</kbd>':p==='ascent'?'ASCENDIENDO…':'DESCENDIENDO…';
    }else if(scan){
      this.dom.landing.textContent=`SONDEO DE ${scan.body.name.toUpperCase()} · ${Math.ceil(scan.remaining)} S`;
      this.dom.landButton.disabled=true;this.dom.landButton.textContent='ANALIZANDO ATMÓSFERA…';
    }else if(candidate){
      this.dom.landing.textContent=candidate.body.isRocky?'ZONA DE ATERRIZAJE DISPONIBLE':'RECONOCIMIENTO ATMOSFÉRICO DISPONIBLE';
      this.dom.landButton.disabled=false;
      this.dom.landButton.innerHTML=(candidate.body.isRocky?'ATERRIZAR':'ESCANEAR ATMÓSFERA')+' <kbd>L</kbd>';
    }else{
      this.dom.landing.textContent='VIAJA HACIA UN PLANETA O LA LUNA';
      this.dom.landButton.disabled=true;this.dom.landButton.innerHTML='ATERRIZAJE <kbd>L</kbd>';
    }
    this.expansion?.updateUI();
    this.dom.state.textContent=this.isPaused?'EN PAUSA':landing?(landing.phase==='landed'?'EXPLORACIÓN SUPERFICIAL':landing.phase==='descent'?'ATERRIZAJE GUIADO':'DESPEGUE'):scan?'SONDEO ATMOSFÉRICO':this.flight.autopilot?(this.flight.waypoint?'DESVÍO DE SEGURIDAD':'PILOTO AUTOMÁTICO'):this.flight.driveIndex===3&&speed>1000?'HIPERIMPULSO':'VUELO MANUAL';
    const m=this.missions.getCurrent();
    this.dom.missionTitle.textContent=m?.title||'¡TIERRA SALVADA!';
    this.dom.missionDescription.textContent=m?.description||'Has reunido los siete materiales y activado el estabilizador de la Tierra. ¡Misión cumplida!';
    this.dom.missionProgress.textContent=m?`${this.missions.getProgress()} / ${m.goal}`:'8 / 8 MISIONES';
    this.dom.missionBar.style.width=m?`${Math.min(100,100*this.missions.getProgress()/m.goal)}%`:'100%';
    this.dom.score.textContent=this.missions.score.toLocaleString('es-PE')+' PTS';
    this.dom.visited.replaceChildren();
    for(const body of this.system.bodies){
      const el=document.createElement('span');el.className='visit-tag'+((body.name==='Tierra'?this.missions.earthSaved:this.expansion.materials.has(body.name))?' done':'');
      el.textContent=((body.name==='Tierra'?this.missions.earthSaved:this.expansion.materials.has(body.name))?'✓ ':'○ ')+(body.name==='Tierra'?'Tierra (destino)':body.name);
      this.dom.visited.appendChild(el);
    }
    const lunarEl=document.createElement('span');lunarEl.className='visit-tag'+(this.missions.lunarLanding?' done':'');
    lunarEl.textContent=(this.missions.lunarLanding?'✓ ':'○ ')+'Luna';
    lunarEl.title='Bonus: aterriza sobre la Luna';this.dom.visited.appendChild(lunarEl);
    this.dom.pointer.classList.toggle('hidden',!this.flight.target);
    if(this.flight.target){
      const pos=this.flight.target.mesh.position.clone().project(this.scene.camera);
      let arrow='⌖';
      if(pos.z>1)arrow='↶';
      else if(Math.abs(pos.x)>0.4||Math.abs(pos.y)>0.4)arrow=pos.x>=0?'↗':'↖';
      this.dom.pointerText.textContent=`${arrow} ${this.flight.target.name.toUpperCase()} · ${Math.round(distance).toLocaleString('es-PE')} u`;
    }
  }
  update(rawDt){
    const dt=Math.min(rawDt,.055);
    this.ship.position=this.ship.group.position;
    this.ship.position=this.ship.group.position;
    if(this.started&&!this.isPaused&&!window.SolarQuestCinema?.isPlaying()){
      this.system.update(dt);
      this.expansion.beforeFlight(dt);
      this.flight.update(dt);
      this.expansion.afterFlight(dt);
      this.combat.update(dt);
      this.missions.update(this.ship,this.system,this.flight,this.expansion);
    }
    if(this.started){this.camera.update(dt);this.map.update(dt);}
    this.hudElapsed+=rawDt;
    if(this.hudElapsed>.16){this.hudElapsed=0;this.updateHUD();}
    this.fpsFrames++;this.fpsTime+=rawDt;
    if(this.fpsTime>.7){
      this.dom.fps.textContent=Math.round(this.fpsFrames/this.fpsTime)+' FPS';
      this.fpsFrames=0;this.fpsTime=0;
    }
  }
}


/* === main.js === */








const clock=new THREE.Clock();
const scene=new SceneManager(document.getElementById('viewport'));
const system=new SolarSystem(scene.scene);
const ship=new Spaceship(scene.scene);
let game=null;
const flight=new FlightControls(ship,scene.renderer.domElement,system,(message)=>game?.toast(message));
flight.resetNearEarth();
const camera=new FlightCamera(scene.camera,ship,system,flight);
game=new GameManager(scene,system,ship,flight,camera);
camera.update(.016);

// Punto de diagnóstico accesible desde la consola para comprobar controles, misiones y viajes.
window.SolarQuest={game,scene,system,ship,flight,camera,combat:game.combat,version:'6.0.0-Rescate-Planetario'};

let crashed=false;
function loop(){
  if(crashed)return;
  requestAnimationFrame(loop);
  const dt=clock.getDelta();
  try {game.update(dt);window.SQAudio?.update(game,dt);scene.render();}
  catch(error){crashed=true;console.error('Error durante SolarQuest',error);game.flight.enabled=false;document.getElementById('fatalError').classList.remove('hidden');document.getElementById('errorMessage').textContent=error.message;}
}
loop();

})();
