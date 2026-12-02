import * as THREE from '../vendor/three-loader.js';
import {FLIGHT_MODES} from '../controls/FlightControls.js';
import {CAMERA_NAMES} from '../controls/FlightCamera.js';
import {MISSION_DEFINITIONS,MissionManager} from './MissionManager.js';
import {NavigationMap} from '../ui/NavigationMap.js';

export class GameManager{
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
      pointer:document.getElementById('targetPointer'),pointerText:document.getElementById('pointerText'),fps:document.getElementById('fpsValue')
    };
    this.bindUI();this.updateHUD();
    const ready=document.getElementById('loadingStatus');ready.textContent='SISTEMA LISTO · 8 PLANETAS DISPONIBLES';
    document.getElementById('startButton').disabled=false;
    document.getElementById('startButton').addEventListener('click',()=>this.start());
  }
  start(){
    if(this.started)return;
    this.started=true;this.flight.enabled=true;
    this.dom.welcome.classList.add('hidden');
    for(const id of ['topbar','left','right','footer','center'])this.dom[id].classList.remove('hidden');
    this.camera.justSwitched=true;this.updateHUD();
    this.toast('BIENVENIDO, PILOTO. ABRE EL MAPA CON M PARA EXPLORAR.');
  }
  toast(message){
    const el=this.dom.toast;el.textContent=message;el.classList.remove('hidden');
    if(this.toastTimeout)clearTimeout(this.toastTimeout);
    this.toastTimeout=setTimeout(()=>el.classList.add('hidden'),3200);
  }
  bindUI(){
    document.getElementById('mapButton').addEventListener('click',()=>this.map.toggle());
    document.getElementById('helpButton').addEventListener('click',()=>this.toggleHelp());
    document.getElementById('helpClose').addEventListener('click',()=>this.toggleHelp(false));
    document.getElementById('helpCloseSecondary').addEventListener('click',()=>this.toggleHelp(false));
    document.getElementById('resumeButton').addEventListener('click',()=>this.togglePause(false));
    document.getElementById('autopilotButton').addEventListener('click',()=>{this.flight.toggleAutopilot();this.updateHUD();});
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
      else if(key==='KeyC'){this.camera.cycle();this.dom.camera.textContent='◉ '+CAMERA_NAMES[this.camera.mode];}
      else if(key==='KeyO'){
        this.orbitsVisible=!this.orbitsVisible;this.system.setOrbitVisibility(this.orbitsVisible);
        this.toast(`ÓRBITAS ${this.orbitsVisible?'VISIBLES':'OCULTAS'}`);
      }else if(key==='KeyR'){this.flight.resetNearEarth();this.camera.justSwitched=true;this.toast('NAVE REUBICADA CERCA DE LA TIERRA');}
    });
  }
  setMode(index){
    this.flight.setDrive(index);
    document.querySelectorAll('#flightModeButtons button').forEach(b=>b.classList.toggle('active',Number(b.dataset.mode)===this.flight.driveIndex));
    this.toast('PROPULSIÓN: '+FLIGHT_MODES[this.flight.driveIndex].label);
    this.updateHUD();
  }
  updateBlocked(){
    this.flight.blocked=this.map.opened||this.helpOpen||this.isPaused;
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
    this.dom.drive.textContent=mode.label;
    this.dom.target.textContent=this.flight.target?.name.toUpperCase()||'SIN DESTINO';
    const distance=this.flight.target?this.ship.group.position.distanceTo(this.flight.target.mesh.position):null;
    this.dom.distance.textContent=distance===null?'—':Math.round(distance).toLocaleString('es-PE')+' u';
    const nearest=this.system.getNearest(this.ship.group.position).body;
    this.dom.nearest.textContent=nearest?.name.toUpperCase()||'—';
    this.dom.autopilot.textContent=this.flight.autopilot?'ACTIVADO':'DESACTIVADO';
    document.getElementById('autopilotButton').innerHTML=this.flight.autopilot?'DESACTIVAR PILOTO <kbd>G</kbd>':'ACTIVAR PILOTO <kbd>G</kbd>';
    this.dom.state.textContent=this.isPaused?'EN PAUSA':this.flight.autopilot?(this.flight.waypoint?'DESVÍO DE SEGURIDAD':'PILOTO AUTOMÁTICO'):this.flight.driveIndex===3&&speed>1000?'HIPERIMPULSO':'VUELO MANUAL';
    const m=this.missions.getCurrent();
    this.dom.missionTitle.textContent=m?.title||'EXPEDICIÓN COMPLETADA';
    this.dom.missionDescription.textContent=m?.description||'Has completado las seis misiones. ¡Exploración finalizada!';
    this.dom.missionProgress.textContent=m?`${this.missions.getProgress()} / ${m.goal}`:'6 / 6 MISIONES';
    this.dom.missionBar.style.width=m?`${Math.min(100,100*this.missions.getProgress()/m.goal)}%`:'100%';
    this.dom.score.textContent=this.missions.score.toLocaleString('es-PE')+' PTS';
    this.dom.visited.replaceChildren();
    for(const body of this.system.bodies){
      const el=document.createElement('span');el.className='visit-tag'+(this.missions.visited.has(body.name)?' done':'');
      el.textContent=(this.missions.visited.has(body.name)?'✓ ':'○ ')+body.name;
      this.dom.visited.appendChild(el);
    }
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
    if(this.started&&!this.isPaused){
      this.system.update(dt);
      this.flight.update(dt);
      this.missions.update(this.ship,this.system);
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
