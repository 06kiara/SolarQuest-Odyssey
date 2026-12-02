import * as THREE from '../vendor/three-loader.js';

/** Nave SQ-01, geometría original construida en Three.js; no requiere archivos GLB. */
export class Spaceship {
  constructor(scene){
    this.group=new THREE.Group();this.group.name='SQ-01 Odyssey';
    this.model=new THREE.Group();this.group.add(this.model);
    this.velocity=new THREE.Vector3();this.travelled=0;this.thrust=.1;
    this.engineLights=[];
    const hull=new THREE.MeshStandardMaterial({color:0x889cb1,metalness:.75,roughness:.29});
    const shadow=new THREE.MeshStandardMaterial({color:0x1c3248,metalness:.6,roughness:.38});
    const panels=new THREE.MeshStandardMaterial({color:0x2c5e87,metalness:.6,roughness:.32});
    const glass=new THREE.MeshStandardMaterial({color:0x2cdbf2,emissive:0x095c91,emissiveIntensity:.65,metalness:.72,roughness:.16});
    const glow=new THREE.MeshBasicMaterial({color:0x53eaff});
    const jet=new THREE.MeshBasicMaterial({color:0x3bc5ff,transparent:true,opacity:.45,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    const add=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
      const obj=new THREE.Mesh(geo,mat);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);
      this.model.add(obj);return obj;
    };
    // Fuselaje longitudinal, nariz y cabina.
    add(new THREE.CylinderGeometry(1.2,1.55,10,12),hull,0,0,0,Math.PI/2);
    add(new THREE.ConeGeometry(1.17,5.3,12),hull,0,0,-7.5,-Math.PI/2);
    add(new THREE.SphereGeometry(1.18,16,12),glass,0,.76,-2.9,0,0,0).scale.set(.95,.55,1.75);
    add(new THREE.BoxGeometry(2.8,.45,6.5),shadow,0,-.7,1.7);
    // Alas en flecha con puntas y aletas.
    for(const side of [-1,1]){
      const wing=add(new THREE.BoxGeometry(6.8,.18,4.7),panels,side*4.05,-.2,2.1,0,-side*.26,side*.03);
      wing.scale.set(1,1,.91);
      add(new THREE.BoxGeometry(.32,2.1,3.15),shadow,side*7.3,.7,2.75,0,0,side*.13);
      add(new THREE.BoxGeometry(3.4,.08,.35),glass,side*4.2,-.03,.8,0,-side*.25);
      add(new THREE.BoxGeometry(.68,.8,2.9),hull,side*1.6,-.75,4.15);
      add(new THREE.CylinderGeometry(.62,.62,.48,12),shadow,side*1.6,-.73,5.65,Math.PI/2);
      const reactor=add(new THREE.CylinderGeometry(.39,.48,.1,12),glow,side*1.6,-.73,5.93,Math.PI/2);
      this.engineLights.push(reactor);
      const flame=add(new THREE.ConeGeometry(.43,3.9,9,1,true),jet,side*1.6,-.73,8.0,Math.PI/2);
      this.engineLights.push(flame);
      add(new THREE.BoxGeometry(.45,.12,.38),glow,side*7.36,1.72,2.6);
    }
    add(new THREE.BoxGeometry(.25,1.9,3.5),panels,0,1.6,4.7);
    add(new THREE.BoxGeometry(.5,.1,7),glass,0,.2,-2.6);
    this.createWarpStreaks();
    this.group.position.set(0,0,0);
    scene.add(this.group);
  }
  createWarpStreaks(){
    const count=170,arr=new Float32Array(count*6);
    for(let i=0;i<count;i++){
      const x=(Math.random()-.5)*210,y=(Math.random()-.5)*135,z=(Math.random()-.5)*420;
      arr.set([x,y,z,x,y,z+35+Math.random()*110],i*6);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(arr,3));
    this.warpMaterial=new THREE.LineBasicMaterial({color:0x71c9f9,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    this.warpStreaks=new THREE.LineSegments(geo,this.warpMaterial);
    this.warpStreaks.visible=false;
    this.group.add(this.warpStreaks);
  }
  setPosition(position){this.group.position.copy(position);this.velocity.set(0,0,0);}
  updateVisuals(time,velocityFraction,isWarp=false){
    this.warpStreaks.visible=isWarp;
    this.warpMaterial.opacity=isWarp?Math.min(.58,.15+velocityFraction*.43):0;
    this.warpStreaks.position.z=isWarp?((time*470)%340)-170:0;
    const f=Math.max(.1,Math.min(1,velocityFraction));
    for(const engine of this.engineLights){
      if(engine.geometry.type==='ConeGeometry'){
        engine.scale.set(1,Math.max(.35,f*(.92+.14*Math.sin(time*35))),1);
        engine.material.opacity=.24+f*.48;
      }else{
        engine.scale.setScalar(.9+Math.sin(time*17)*.06+f*.4);
      }
    }
  }
}
