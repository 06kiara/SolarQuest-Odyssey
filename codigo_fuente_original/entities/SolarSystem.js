import * as THREE from '../vendor/three-loader.js';
import {CelestialBody} from './CelestialBody.js';

/* Se preservan las 10 texturas planetarias del ZIP original.
   Unidades deliberadamente de videojuego, NO kilómetros ni escala astronómica exacta. */
export const PLANET_DATA = Object.freeze([
  {name:'Mercurio',radius:12,distance:2450,orbitSpeed:.0083,rotationSpeed:.18,axialTilt:.03,phase:.9,color:0x999087,textureUrl:'./assets/textures/mercury.jpg',info:'El planeta más cercano al Sol.'},
  {name:'Venus',radius:23,distance:4100,orbitSpeed:.0065,rotationSpeed:-.08,axialTilt:177.4,phase:2.1,color:0xcda976,textureUrl:'./assets/textures/venus.jpg',info:'Mundo rocoso con atmósfera muy densa.'},
  {name:'Tierra',radius:26,distance:6300,orbitSpeed:.0047,rotationSpeed:.29,axialTilt:23.4,phase:.2,color:0x318cd2,textureUrl:'./assets/textures/earth.jpg',info:'Nuestro planeta natal. Punto de partida.'},
  {name:'Marte',radius:18,distance:10100,orbitSpeed:.0039,rotationSpeed:.25,axialTilt:25.2,phase:.85,color:0xc26742,textureUrl:'./assets/textures/mars.jpg',info:'El planeta rojo. Primer destino interplanetario.'},
  {name:'Júpiter',radius:94,distance:18700,orbitSpeed:.0021,rotationSpeed:.52,axialTilt:3.1,phase:1.75,color:0xd8b88f,textureUrl:'./assets/textures/jupiter.jpg',info:'El gigante gaseoso de nuestro sistema.'},
  {name:'Saturno',radius:82,distance:28500,orbitSpeed:.00165,rotationSpeed:.41,axialTilt:26.7,phase:2.8,color:0xe5d3a4,textureUrl:'./assets/textures/saturn.jpg',ring:{innerRadius:1.35,outerRadius:2.55,textureUrl:'./assets/textures/saturn_ring.png'},info:'Famoso por sus enormes anillos de hielo.'},
  {name:'Urano',radius:52,distance:41500,orbitSpeed:.0010,rotationSpeed:-.34,axialTilt:97.8,phase:4.1,color:0x78d6e6,textureUrl:'./assets/textures/uranus.jpg',info:'Gigante helado con eje de rotación inclinado.'},
  {name:'Neptuno',radius:51,distance:57000,orbitSpeed:.00075,rotationSpeed:.31,axialTilt:28.3,phase:5.35,color:0x496ddf,textureUrl:'./assets/textures/neptune.jpg',info:'El planeta más lejano del sistema solar.'},
]);

export class SolarSystem {
  constructor(scene){
    this.scene=scene;
    this.textureLoader=new THREE.TextureLoader();
    this.sharedGeometry=new THREE.SphereGeometry(1,64,48);
    this.bodies=[];
    this.sunRadius=215;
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
    const moonTexture=this.textureLoader.load('./assets/textures/mercury.jpg');
    moonTexture.colorSpace=THREE.SRGBColorSpace;
    this.moonMesh=new THREE.Mesh(new THREE.SphereGeometry(6,24,16),new THREE.MeshStandardMaterial({map:moonTexture,roughness:1,color:0xb0b6bf}));
    this.moonMesh.name='Luna';
    scene.add(this.moonMesh);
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
  getBody(name){return this.bodies.find(body=>body.name===name)||null;}
  getNearest(position){
    let nearest=null, closest=Infinity;
    for(const body of this.bodies){const d=position.distanceTo(body.mesh.position)-body.radius;
      if(d<closest){closest=d;nearest=body;}}
    return {body:nearest,distance:Math.max(0,closest)};
  }
  setOrbitVisibility(visible){this.bodies.forEach(body=>body.orbitLine.visible=visible);}
  update(dt){
    this.sunMesh.rotation.y+=.06*dt;
    for(const body of this.bodies)body.update(dt);
    this.moonOrbit=(this.moonOrbit+dt*.032)%(2*Math.PI);
    const earth=this.getBody('Tierra');
    this.moonMesh.position.copy(earth.mesh.position).add(new THREE.Vector3(Math.cos(this.moonOrbit)*125,12,Math.sin(this.moonOrbit)*125));
    this.moonMesh.rotation.y+=.12*dt;
  }
}
