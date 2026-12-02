import * as THREE from '../vendor/three-loader.js';

/** Adaptación de los cuerpos celestes texturizados del proyecto EF_COMPUTACIONGRAFICA. */
export class CelestialBody {
  constructor({name, radius, distance, orbitSpeed, rotationSpeed, axialTilt=0,
    textureUrl, color, phase=0, ring=null, textureLoader, sharedGeometry}) {
    Object.assign(this,{name,radius,distance,orbitSpeed,rotationSpeed,color});
    this.angle=phase;
    this.ringOuterRadius=ring?radius*ring.outerRadius:0;
    this.orbitGroup=new THREE.Group();
    this.mesh=new THREE.Mesh(sharedGeometry,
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
  getVisitRadius(){return this.ringOuterRadius?this.ringOuterRadius+125:this.radius+Math.max(95,this.radius*.85);}
  getNavigationRadius(){return this.ringOuterRadius?this.ringOuterRadius+80:this.radius+Math.max(60,this.radius*.8);}
  getCollisionRadius(){return this.radius+14;}
  update(dt){
    this.angle=(this.angle+this.orbitSpeed*dt)%(Math.PI*2);
    this.mesh.position.set(Math.cos(this.angle)*this.distance,0,Math.sin(this.angle)*this.distance);
    this.mesh.rotation.y+=this.rotationSpeed*dt;
  }
}
