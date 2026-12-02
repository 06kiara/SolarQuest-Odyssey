import * as THREE from '../vendor/three-loader.js';

export const CAMERA_NAMES=['CÁMARA EXTERNA','VISTA DE CABINA','VISTA PANORÁMICA'];
export class FlightCamera{
  constructor(camera,ship){this.camera=camera;this.ship=ship;this.mode=0;this.justSwitched=true;}
  cycle(){this.mode=(this.mode+1)%3;this.justSwitched=true;}
  update(dt){
    const group=this.ship.group;
    let offset,look;
    if(this.mode===0){offset=new THREE.Vector3(0,11,42);look=new THREE.Vector3(0,2,-62);}
    else if(this.mode===1){offset=new THREE.Vector3(0,3.1,-3.8);look=new THREE.Vector3(0,3,-120);}
    else{offset=new THREE.Vector3(0,95,150);look=new THREE.Vector3(0,-5,-10);}
    this.ship.model.visible=this.mode!==1;
    const pos=offset.applyQuaternion(group.quaternion).add(group.position);
    const focus=look.applyQuaternion(group.quaternion).add(group.position);
    const alpha=this.justSwitched?1:1-Math.exp(-dt*5.5);
    this.camera.position.lerp(pos,alpha);
    const quat=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(this.camera.position,focus,new THREE.Vector3(0,1,0)));
    this.camera.quaternion.slerp(quat,alpha);
    const nextFov=this.ship.warpStreaks.visible?79:68;
    if(Math.abs(this.camera.fov-nextFov)>.05){this.camera.fov+=(nextFov-this.camera.fov)*Math.min(1,dt*4);this.camera.updateProjectionMatrix();}
    this.justSwitched=false;
  }
}
