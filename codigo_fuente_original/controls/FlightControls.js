import * as THREE from '../vendor/three-loader.js';

export const FLIGHT_MODES=Object.freeze([
  {label:'PRECISIÓN',speed:180},
  {label:'CRUCERO',speed:1100},
  {label:'RÁPIDO',speed:3600},
  {label:'HIPERIMPULSO',speed:10500},
]);

const VECTOR_UP=new THREE.Vector3(0,1,0);
const VECTOR_FORWARD=new THREE.Vector3(0,0,-1);

function segmentSphereHit(from,to,center,radius){
  const d=new THREE.Vector3().subVectors(to,from),len2=d.lengthSq();
  if(len2<1e-12)return from.distanceToSquared(center)<radius*radius;
  const t=THREE.MathUtils.clamp(new THREE.Vector3().subVectors(center,from).dot(d)/len2,0,1);
  return from.clone().addScaledVector(d,t).distanceToSquared(center)<radius*radius;
}

export class FlightControls {
  constructor(ship,canvas,solarSystem,notify){
    this.ship=ship;this.canvas=canvas;this.solarSystem=solarSystem;this.notify=notify;
    this.keys=new Set();this.driveIndex=0;this.autopilot=false;this.target=null;this.waypoint=null;
    this.enabled=false;this.blocked=false;this.dragging=false;this.warpTime=0;this.clock=0;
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
  setDrive(index){if(Number.isInteger(index)&&index>=0&&index<FLIGHT_MODES.length)this.driveIndex=index;}
  setDestination(body){this.target=body;this.waypoint=null;if(this.autopilot)this.autopilot=false;}
  toggleAutopilot(){
    if(this.autopilot){this.autopilot=false;this.notify('PILOTO AUTOMÁTICO DESACTIVADO');return false;}
    if(!this.target){this.notify('SELECCIONA UN DESTINO EN EL MAPA (M)');return false;}
    this.autopilot=true;this.waypoint=null;this.notify(`RUTA AUTOMÁTICA: ${this.target.name.toUpperCase()}`);return true;
  }
  cancelAutopilot(){this.autopilot=false;this.waypoint=null;}
  turnShip(dx,dy){
    const max=90, yaw=-THREE.MathUtils.clamp(dx,-max,max)*.0022;
    const pitch=-THREE.MathUtils.clamp(dy,-max,max)*.0022;
    this.ship.group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(VECTOR_UP,yaw));
    this.ship.group.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch));
  }
  resetNearEarth(){
    const earth=this.solarSystem.getBody('Tierra'),mars=this.solarSystem.getBody('Marte');
    const start=earth.getPosition().add(new THREE.Vector3(10,38,260));
    this.ship.setPosition(start);
    this.ship.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(start,mars.mesh.position,VECTOR_UP));
    this.cancelAutopilot();this.keys.clear();
  }
  update(dt){
    this.clock+=dt;if(!this.enabled||this.blocked)return {arrived:null,collision:null};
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
    const maxSpeed=FLIGHT_MODES[this.driveIndex].speed;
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
            ...this.solarSystem.bodies.filter(b=>b!==this.target).map(b=>({name:b.name,center:b.mesh.position,radius:b.radius+145}))];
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
    const rate=this.autopilot?4.8:2.9;
    ship.velocity.lerp(desired,1-Math.exp(-dt*rate));
    if(ship.velocity.lengthSq()<.02)ship.velocity.set(0,0,0);
    const from=ship.group.position.clone();
    const to=from.clone().addScaledVector(ship.velocity,dt);
    // Barrido contra esferas para que hiperimpulso no atraviese un planeta.
    let hit=null;
    for(const object of [{name:'Sol',radius:this.solarSystem.sunRadius,position:new THREE.Vector3(0,0,0)},
      ...this.solarSystem.bodies.map(b=>({name:b.name,radius:b.getCollisionRadius(),position:b.mesh.position}))]){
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
    return {arrived,collision:hit};
  }
}
