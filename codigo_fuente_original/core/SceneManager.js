import * as THREE from '../vendor/three-loader.js';

export class SceneManager {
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
