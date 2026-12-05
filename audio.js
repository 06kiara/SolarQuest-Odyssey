/* SOLARQUEST ODYSSEY 9 — audio espacial procedural 3D, autónomo, offline.
   - Disparo propio nítido y directo.
   - Radar acústico 3D de OVNIs: dirección (izq/der) y cercanía (tono/volumen).
   - Presencia sonora del Sol, rotación/proximidad de planetas y Luna, y sonar de cápsulas/muestras.
   - Explosiones, impactos, acoplamiento, despegue y disparos enemigos espacializados en 3D. */
(()=>{'use strict';
const AC=window.AudioContext||window.webkitAudioContext;
const n=(x,a=0,b=1)=>Math.min(b,Math.max(a,Number.isFinite(+x)?+x:a));

class SolarQuestAudio{
 constructor(){
  this.ctx=null;this.master=null;this.groups={};this.active=true;
  this.level={music:.34,effects:.66,engine:.35,voice:.8};
  this.mode='menu';this.time=0;this.lastNote=0;this.noteIndex=0;
  this.lastAlarm=0;this.lastShot=0;this.lastHit=0;this.lastUi=0;this.lastWarp=0;this.lastSonar=0;
  this.lastCueTime=0;this.lastCueKey='';this.voiceEnabled=true;
  this.prevWarp=false;this.prevDanger=0;this.started=false;this.muted=false;
  this.engineOsc=null;this.engineGain=null;this.engineFilter=null;this.engineSub=null;
  this.windOsc=null;this.windGain=null;this.thrusterNoise=null;this.thrusterFilter=null;this.thrusterGain=null;
  this.sunOsc=null;this.sunSub=null;this.sunFilter=null;this.sunGain=null;this.sunPanner=null;
  this.planetNodes=new Map();
  this.noise=null;this.voiceOn=false;this.ambientIndex=0;this.error='';
  this.ufoNodes=new Map();
  try{
   let saved=JSON.parse(localStorage.getItem('sq_audio_config')||'null');
   if(saved){
    for(let k of Object.keys(this.level))if(k in saved)this.level[k]=n(saved[k]);
    this.muted=!!saved.muted;
   }
  }catch(e){}
 }

 init(){
  if(this.ctx||!AC)return;
  try{
   this.ctx=new AC();
   const c=this.ctx;
   this.master=c.createGain();
   this.master.gain.value=this.muted?0:.64;
   this.master.connect(c.destination);

   for(let k of ['music','effects','engine']){
    const g=c.createGain();
    g.gain.value=this.level[k];
    g.connect(this.master);
    this.groups[k]=g;
   }

   this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate);
   const x=this.noise.getChannelData(0);
   for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;

   // Motor principal + subgrave + filtro dinámico.
   this.engineOsc=c.createOscillator();
   this.engineSub=c.createOscillator();
   this.engineGain=c.createGain();
   this.engineFilter=c.createBiquadFilter();
   this.engineFilter.type='lowpass';
   this.engineFilter.frequency.value=320;
   this.engineFilter.Q.value=2.4;
   this.engineGain.gain.value=0;

   this.engineOsc.type='sawtooth';
   this.engineSub.type='sine';
   const subgain=c.createGain();
   subgain.gain.value=.38;

   this.engineOsc.connect(this.engineFilter);
   this.engineSub.connect(subgain);
   subgain.connect(this.engineFilter);
   this.engineFilter.connect(this.engineGain);
   this.engineGain.connect(this.groups.engine);

   this.engineOsc.frequency.value=55;
   this.engineSub.frequency.value=27.5;
   this.engineOsc.start();
   this.engineSub.start();

   // Viento / estela de hiperimpulso.
   this.windOsc=c.createOscillator();
   this.windOsc.type='triangle';
   this.windGain=c.createGain();
   this.windGain.gain.value=0;
   this.windOsc.frequency.value=120;
   this.windOsc.connect(this.windGain);
   this.windGain.connect(this.groups.engine);
   this.windOsc.start();

   // Soplo continuo de propulsor al acelerar.
   this.thrusterNoise=c.createBufferSource();
   this.thrusterNoise.buffer=this.noise;
   this.thrusterNoise.loop=true;
   this.thrusterFilter=c.createBiquadFilter();
   this.thrusterFilter.type='bandpass';
   this.thrusterFilter.frequency.value=240;
   this.thrusterFilter.Q.value=1.1;
   this.thrusterGain=c.createGain();
   this.thrusterGain.gain.value=0;
   this.thrusterNoise.connect(this.thrusterFilter);
   this.thrusterFilter.connect(this.thrusterGain);
   this.thrusterGain.connect(this.groups.engine);
   this.thrusterNoise.start();

   // Presencia ambiental del Sol (rugido grave + filtro solar modulado).
   this.sunOsc=c.createOscillator();
   this.sunSub=c.createOscillator();
   this.sunFilter=c.createBiquadFilter();
   this.sunGain=c.createGain();
   this.sunOsc.type='sawtooth';
   this.sunSub.type='sine';
   this.sunOsc.frequency.value=44;
   this.sunSub.frequency.value=22;
   this.sunFilter.type='lowpass';
   this.sunFilter.frequency.value=140;
   this.sunFilter.Q.value=3.0;
   this.sunGain.gain.value=0.0001;

   const sunSubGain=c.createGain();
   sunSubGain.gain.value=.55;
   this.sunOsc.connect(this.sunFilter);
   this.sunSub.connect(sunSubGain);
   sunSubGain.connect(this.sunFilter);
   this.sunFilter.connect(this.sunGain);

   if(typeof c.createStereoPanner==='function'){
    this.sunPanner=c.createStereoPanner();
    this.sunPanner.pan.value=0;
    this.sunGain.connect(this.sunPanner);
    this.sunPanner.connect(this.groups.engine);
   }else{
    this.sunGain.connect(this.groups.engine);
   }

   this.sunOsc.start();
   this.sunSub.start();

   this.error='';
   this.updateGains();
  }catch(e){
   console.warn('Audio no disponible:',e);
   this.ctx=null;
   this.error=String(e?.message||e);
  }
 }

 wake(){
  this.init();
  if(this.ctx&&this.ctx.state!=='running'){
   this.ctx.resume().then(()=>{
    this.updateGains();
    this.syncUI();
   }).catch(e=>{
    this.error=String(e?.message||e);
    this.syncUI();
   });
  }
  this.updateGains();
  this.syncUI();
 }

 save(){
  try{
   localStorage.setItem('sq_audio_config',JSON.stringify({...this.level,muted:this.muted}));
  }catch(e){}
 }

 updateGains(){
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  this.master.gain.setTargetAtTime(this.muted?0:.64,t,.045);
  for(let k of Object.keys(this.groups))this.groups[k].gain.setTargetAtTime(this.level[k],t,.07);
 }

 setVolume(k,v){
  if(!(k in this.level))return;
  this.level[k]=n(v);
  this.updateGains();
  this.save();
  this.syncUI();
 }

 toggle(){
  const inactive=!this.ctx||this.ctx.state!=='running';
  if(inactive||this.muted){
   this.muted=false;
   this.wake();
   this.updateGains();
   this.save();
   this.syncUI();
   this.test();
  }else{
   this.muted=true;
   if('speechSynthesis' in window){try{window.speechSynthesis.cancel();}catch(e){}}
   this.updateGains();
   this.save();
   this.syncUI();
  }
 }

 test(){
  this.muted=false;
  this.level.effects=Math.max(.65,this.level.effects);
  this.updateGains();
  this.save();
  this.wake();
  const sound=()=>{
   this.tone(523,.22,'sine',.32,'effects');
   this.tone(659,.24,'sine',.29,'effects',0,.22);
   this.tone(784,.36,'sine',.31,'effects',0,.46);
   this.syncUI();
  };
  if(this.ctx?.state==='running')sound();
  else if(this.ctx)this.ctx.resume().then(sound).catch(e=>{
   this.error=e?.message||String(e);
   this.syncUI();
  });
 }

 syncUI(){
  const b=document.getElementById('sqAudioBtn');
  if(b){
   b.textContent=this.muted?'🔇 AUDIO':'🔊 AUDIO';
   b.setAttribute('aria-pressed',String(!this.muted));
  }
  for(let k of Object.keys(this.level)){
   const el=document.getElementById('sqAudio-'+k);
   if(el){
    el.value=Math.round(this.level[k]*100);
    const val=document.getElementById('sqAudio-value-'+k);
    if(val)val.textContent=el.value+'%';
   }
  }
  const st=document.getElementById('sqAudioStatus');
  if(st){
   st.textContent=!AC?'Este navegador no admite Web Audio.':
    this.error?'ERROR DE AUDIO: '+this.error:
    this.muted?'Audio silenciado':
    this.ctx?.state==='running'?'Audio 3D activado y listo para reproducir':
    this.ctx?'Audio pendiente de autorización del navegador. Pulsa PROBAR SONIDO.':
    'Pulsa PROBAR SONIDO para activar el audio.';
  }
 }

 // Calcula paneo (-1 izq a +1 der) y atenuación por distancia relativa a la cámara/nave
 _spatialMetrics(game,pos,maxDist=1600){
  if(!game||!pos)return {pan:0,gain:1,dist:0,forwardDot:0};
  const cam=game.scene?.camera||game.camera?.camera||game.camera;
  const refPos=cam?.position||game.ship?.group?.position;
  if(!refPos)return {pan:0,gain:1,dist:0,forwardDot:0};

  const dx=(pos.x||0)-(refPos.x||0);
  const dy=(pos.y||0)-(refPos.y||0);
  const dz=(pos.z||0)-(refPos.z||0);
  const dist=Math.hypot(dx,dy,dz);
  if(dist>maxDist)return {pan:0,gain:0,dist,forwardDot:0};

  let pan=0;
  let forwardDot=0;
  if(cam?.quaternion&&window.THREE&&dist>0.01){
   const invQ=cam.quaternion.clone().conjugate();
   const local=new window.THREE.Vector3(dx,dy,dz).applyQuaternion(invQ).normalize();
   pan=n(local.x,-1,1);
   forwardDot=-local.z;
  }
  const norm=1-n(dist/maxDist,0,1);
  const gain=norm*norm*(forwardDot<0?0.78:1.0);
  return {pan,gain,dist,forwardDot};
 }

 _createStereoPanner(panValue=0,gainValue=1){
  const c=this.ctx;
  const g=c.createGain();
  g.gain.value=n(gainValue,0,1.5);
  if(typeof c.createStereoPanner==='function'){
   const p=c.createStereoPanner();
   p.pan.value=n(panValue,-1,1);
   g.connect(p);
   p.connect(this.groups.effects);
   return {inNode:g,panner:p,cleanup:()=>{try{g.disconnect();p.disconnect();}catch(e){}}};
  }
  g.connect(this.groups.effects);
  return {inNode:g,panner:null,cleanup:()=>{try{g.disconnect();}catch(e){}}};
 }

 toneSpatial(game,pos,freq=440,len=.15,type='sine',gain=.26,slide=0,start=0,maxDist=1800){
  if(!this.ctx||this.muted||this.ctx.state!=='running')return;
  const m=this._spatialMetrics(game,pos,maxDist);
  if(m.gain<=0.01)return;
  const c=this.ctx,t=c.currentTime+start;
  const bus=this._createStereoPanner(m.pan,m.gain);
  const o=c.createOscillator(),g=c.createGain();
  o.type=type;
  o.frequency.setValueAtTime(Math.max(20,freq),t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),t+len);
  g.gain.setValueAtTime(.0001,t);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+.008);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);
  g.connect(bus.inNode);
  o.start(t);
  o.stop(t+len+.04);
  o.onended=()=>{try{g.disconnect();bus.cleanup();}catch(e){}};
 }

 hissSpatial(game,pos,len=.28,gain=.26,hp=300,start=0,maxDist=1800){
  if(!this.ctx||this.muted||this.ctx.state!=='running'||!this.noise)return;
  const m=this._spatialMetrics(game,pos,maxDist);
  if(m.gain<=0.01)return;
  const c=this.ctx,t=c.currentTime+start;
  const bus=this._createStereoPanner(m.pan,m.gain);
  const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  src.buffer=this.noise;
  f.type='highpass';
  f.frequency.value=hp;
  g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(gain,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  src.connect(f);
  f.connect(g);
  g.connect(bus.inNode);
  src.start(t,Math.random());
  src.stop(t+len+.02);
  src.onended=()=>{try{f.disconnect();g.disconnect();bus.cleanup();}catch(e){}};
 }

 tone(freq=440,len=.15,type='sine',gain=.2,category='effects',slide=0,start=0){
  if(!this.ctx||this.muted||this.ctx.state!=='running')return;
  const c=this.ctx,t=c.currentTime+start,o=c.createOscillator(),g=c.createGain();
  o.type=type;
  o.frequency.setValueAtTime(Math.max(20,freq),t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),t+len);
  g.gain.setValueAtTime(.0001,t);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+.008);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(g);
  g.connect(this.groups[category]||this.groups.effects);
  o.start(t);
  o.stop(t+len+.04);
 }

 hiss(len=.28,gain=.2,hp=300,category='effects',start=0){
  if(!this.ctx||this.muted||this.ctx.state!=='running'||!this.noise)return;
  const c=this.ctx,t=c.currentTime+start,src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  src.buffer=this.noise;
  f.type='highpass';
  f.frequency.value=hp;
  g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(gain,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+len);
  src.connect(f);
  f.connect(g);
  g.connect(this.groups[category]||this.groups.effects);
  src.start(t,Math.random());
  src.stop(t+len+.02);
 }

 _cleanSpokenText(text){
  return String(text||'')
   .replace(/[⚠☄💥✓○⌖↶↗↖⚙🔊🔇]/g,' ')
   .replace(/\s*·\s*/g,', ')
   .replace(/\s+/g,' ')
   .trim();
 }

 _speak(spoken,key,toneFreq=590,minGap=2.6,repeatGap=7){
  if(this.muted||!spoken)return;
  const nowSec=performance.now()/1000;
  if(this.lastCueKey===key&&nowSec-this.lastCueTime<repeatGap)return;
  if(nowSec-this.lastCueTime<minGap)return;
  this.lastCueKey=key;
  this.lastCueTime=nowSec;
  this.tone(toneFreq,.075,'sine',.085,'effects',80,0);
  if(this.voiceEnabled&&'speechSynthesis' in window){
   try{
    window.speechSynthesis.cancel();
    const utter=new SpeechSynthesisUtterance(spoken);
    utter.lang='es-PE';
    utter.rate=1.06;
    utter.volume=n(this.level?.voice??.8,.05,1);
    window.speechSynthesis.speak(utter);
   }catch(e){}
  }
 }

 flightNotice(key,spokenText,toneFreq=580){
  const spoken=this._cleanSpokenText(spokenText);
  this._speak(spoken,key,toneFreq,3.5,8);
 }

 toastNotice(message,toneFreq=600){
  const spoken=this._cleanSpokenText(message);
  this._speak(spoken,spoken,toneFreq,2.6,7);
 }

 ui(){
  if(!this.ctx||this.ctx.currentTime-this.lastUi<.12)return;
  this.lastUi=this.ctx.currentTime;
  this.tone(670,.055,'sine',.10);
  this.tone(960,.08,'sine',.06,'effects',0,.035);
 }

 // Disparo propio: directo y nítido en ambos oídos
 shot(){
  if(!this.ctx||this.muted||this.ctx.state!=='running')return;
  const now=this.ctx.currentTime;
  if(now-this.lastShot<.085)return;
  this.lastShot=now;

  const pitch=0.94+Math.random()*0.14;
  this.tone(1680*pitch,.14,'sawtooth',.24,'effects',-1420*pitch,0);
  this.tone(260*pitch,.09,'triangle',.18,'effects',-190*pitch,0);
  this.tone(2450*pitch,.055,'sine',.09,'effects',-1600*pitch,0.01);
  this.hiss(.085,.09,2800,'effects',0);
 }

 enemyShot(pos=null){
  if(!this.ctx||this.muted||this.ctx.state!=='running')return;
  const g=window.SolarQuest?.game;
  if(pos&&g){
   this.toneSpatial(g,pos,320,.16,'square',.16,-140,0,1400);
   this.toneSpatial(g,pos,165,.14,'triangle',.16,-60,0,1400);
   return;
  }
  if(Math.random()>.35)return;
  this.tone(295,.13,'square',.05,'effects',-120);
  this.tone(150,.11,'triangle',.06,'effects',-55);
 }

 explosion(rock=false,pos=null){
  const g=window.SolarQuest?.game;
  if(pos&&g){
   this.hissSpatial(g,pos,rock?.52:.82,rock?.36:.54,rock?90:50,0,2200);
   this.toneSpatial(g,pos,rock?140:105,rock?.48:.74,'sawtooth',rock?.26:.38,-78,0,2200);
   this.toneSpatial(g,pos,rock?68:52,.55,'sine',.28,-28,0,2200);
   return;
  }
  this.hiss(rock?.48:.78,rock?.25:.4,rock?90:50);
  this.tone(rock?140:100,rock?.45:.7,'sawtooth',rock?.17:.25,'effects',-75);
  this.tone(rock?68:50,.52,'sine',.18,'effects',-28);
 }

 impact(){
  if(!this.ctx||this.ctx.currentTime-this.lastHit<.4)return;
  this.lastHit=this.ctx.currentTime;
  this.hiss(.45,.42,75);
  this.tone(105,.55,'sawtooth',.38,'effects',-60);
  this.tone(55,.58,'sine',.22,'effects',-22);
 }

 alert(){
  if(!this.ctx||this.ctx.currentTime-this.lastAlarm<4)return;
  this.lastAlarm=this.ctx.currentTime;
  for(let i=0;i<3;i++){
   this.tone(610,.15,'square',.12,'effects',-160,i*.31);
   this.tone(420,.10,'sine',.11,'effects',0,i*.31+.16);
  }
 }

 collect(){
  this.tone(540,.16,'sine',.18);
  this.tone(720,.16,'sine',.17,'effects',0,.13);
  this.tone(1020,.40,'sine',.19,'effects',0,.3);
 }

 warp(){
  if(!this.ctx||this.ctx.currentTime-this.lastWarp<1.8)return;
  this.lastWarp=this.ctx.currentTime;
  this.tone(55,1.3,'sawtooth',.18,'effects',1400);
  this.hiss(.85,.14,1200);
 }

 landing(){
  this.tone(320,.22,'sine',.14,'effects',-120);
  this.tone(520,.22,'sine',.12,'effects',-150,.20);
 }

 liftoff(){
  this.tone(160,.45,'triangle',.16,'effects',260);
  this.hiss(.38,.08,700,'effects',.04);
 }

 dockSound(){
  this.tone(440,.14,'sine',.14,'effects',0,0);
  this.tone(660,.18,'sine',.14,'effects',0,.12);
 }

 victory(){
  this.mode='victory';
  for(let [i,note] of [523,659,784,1047,784,1047].entries()){
   this.tone(note,.65,'triangle',.22,'music',0,i*.31);
   this.tone(note/2,.68,'sine',.10,'music',0,i*.31);
  }
 }

 cinema(kind){
  this.mode=kind==='victory'?'victory':'cinema';
  if(kind==='victory')this.victory();
  else{
   this.tone(110,.9,'triangle',.10,'music',-30);
   this.tone(220,.7,'sine',.07,'music',30,.2);
  }
 }

 scene(){this.tone(480,.12,'sine',.06);}

 musicTick(){
  if(!this.ctx||this.ctx.state!=='running'||this.muted)return;
  const t=this.ctx.currentTime;
  if(t-this.lastNote<.43)return;
  this.lastNote=t;
  const cinematic=this.mode==='cinema',win=this.mode==='victory';
  const notes=win?[261.63,329.63,392,523.25,659.26,523.25,392,329.63]:
   cinematic?[110,130.81,164.81,196,164.81,130.81,98,130.81]:
   [130.81,196,261.63,293.66,261.63,196,174.61,196];
  const i=this.noteIndex++;
  const note=notes[i%notes.length];
  const p=cinematic?.058:win?.08:.046;
  if(this.noteIndex%2===0){
   this.tone(note,.75,'sine',p,'music');
   if(i%4===0)this.tone(note/2,1.2,'triangle',p*.7,'music');
  }
  if(!cinematic&&!win&&i%8===0)this.hiss(.27,.025,450,'music');
 }

 // Presencia sonora del Sol: sube cuando te acercas a su zona de influencia
 syncSunAudio(game,active){
  if(!this.ctx||!this.sunGain)return;
  const t=this.ctx.currentTime;
  const sunMesh=game?.system?.sunMesh;
  const sunRadius=game?.system?.sunRadius||1320;
  if(!active||this.muted||!sunMesh){
   this.sunGain.gain.setTargetAtTime(0.0001,t,.15);
   return;
  }
  const refPos=game.scene?.camera?.position||game.ship?.group?.position;
  const dist=refPos?refPos.distanceTo(sunMesh.position)-sunRadius:99999;
  const maxSunRange=5200;
  const proximity=1-n(dist/maxSunRange,0,1);
  const m=this._spatialMetrics(game,sunMesh.position,sunRadius+maxSunRange);
  const pulse=1+Math.sin(this.time*5.5)*0.08;
  const vol=proximity>0.01?(0.004+proximity*proximity*0.14):0.0001;

  this.sunOsc.frequency.setTargetAtTime((40+proximity*34)*pulse,t,.12);
  this.sunSub.frequency.setTargetAtTime((20+proximity*16)*pulse,t,.12);
  this.sunFilter.frequency.setTargetAtTime(110+proximity*420,t,.14);
  this.sunGain.gain.setTargetAtTime(vol,t,.14);
  if(this.sunPanner)this.sunPanner.pan.setTargetAtTime(m.pan,t,.08);
 }

 // Rotación y proximidad de planetas y la Luna: zumbido armónico suave que refleja
 // cercanía, dirección izq/der y velocidad de rotación del cuerpo celeste.
 syncPlanetRotationAudio(game,active){
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  const bodies=game?.system?.getNavigableBodies?.();
  if(!active||this.muted||!Array.isArray(bodies)){
   for(const [b,node] of this.planetNodes.entries()){
    try{node.osc.stop();node.lfo.stop();node.osc.disconnect();node.lfo.disconnect();node.gain.disconnect();node.panner?.disconnect();}catch(e){}
    this.planetNodes.delete(b);
   }
   return;
  }

  const nearby=[];
  for(const body of bodies){
   if(!body?.mesh?.position)continue;
   const range=Math.max(950,(body.radius||60)*9.5);
   const m=this._spatialMetrics(game,body.mesh.position,range);
   if(m.gain>0.01){
    nearby.push({body,metrics:m,range});
   }
  }
  nearby.sort((a,b)=>a.metrics.dist-b.metrics.dist);
  const tracked=nearby.slice(0,2);
  const keep=new Set(tracked.map(x=>x.body));

  for(const [b,node] of this.planetNodes.entries()){
   if(!keep.has(b)){
    try{node.osc.stop();node.lfo.stop();node.osc.disconnect();node.lfo.disconnect();node.gain.disconnect();node.panner?.disconnect();}catch(e){}
    this.planetNodes.delete(b);
   }
  }

  for(let idx=0;idx<tracked.length;idx++){
   const {body,metrics,range}=tracked[idx];
   const closeness=1-n(metrics.dist/range,0,1);
   const rotSpeed=Math.abs(body.rotationSpeed||0.15);
   const baseFreq=(body.name==='Luna'?148:92+idx*24)+Math.min(75,rotSpeed*95)+closeness*42;
   const lfoRate=Math.max(0.4,Math.min(5.5,0.6+rotSpeed*4.2+closeness*1.4));
   const targetVol=0.004+closeness*closeness*0.068;

   let entry=this.planetNodes.get(body);
   if(!entry){
    const c=this.ctx;
    const osc=c.createOscillator();
    osc.type='sine';
    osc.frequency.value=baseFreq;

    const lfo=c.createOscillator();
    lfo.type='sine';
    lfo.frequency.value=lfoRate;

    const lfoGain=c.createGain();
    lfoGain.gain.value=3.5+rotSpeed*12;

    const gain=c.createGain();
    gain.gain.value=0.0001;

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(gain);

    let panner=null;
    if(typeof c.createStereoPanner==='function'){
     panner=c.createStereoPanner();
     panner.pan.value=metrics.pan;
     gain.connect(panner);
     panner.connect(this.groups.engine);
    }else{
     gain.connect(this.groups.engine);
    }

    osc.start(t);
    lfo.start(t);
    entry={osc,lfo,lfoGain,gain,panner};
    this.planetNodes.set(body,entry);
   }

   entry.osc.frequency.setTargetAtTime(baseFreq,t,.1);
   entry.lfo.frequency.setTargetAtTime(lfoRate,t,.1);
   entry.lfoGain.gain.setTargetAtTime(3.5+rotSpeed*12,t,.1);
   entry.gain.gain.setTargetAtTime(targetVol,t,.12);
   if(entry.panner)entry.panner.pan.setTargetAtTime(metrics.pan,t,.08);
  }
 }

 // Sonar suave para cápsulas orbitales o muestras superficiales cercanas
 syncBeaconSonar(game,active){
  if(!this.ctx||!active||this.muted||this.ctx.state!=='running'||!game)return;
  const shipPos=game.ship?.group?.position;
  if(!shipPos)return;

  let bestPos=null;
  let bestDist=Infinity;

  const caches=game.expansion?.orbitCaches;
  if(Array.isArray(caches)){
   for(const cache of caches){
    if(!cache?.group?.visible||game.expansion?.materials?.has(cache.body?.name))continue;
    const d=cache.group.position.distanceTo(shipPos);
    if(d<bestDist){bestDist=d;bestPos=cache.group.position;}
   }
  }

  const sample=game.expansion?.sampleGroup;
  if(sample?.visible){
   const d=sample.position.distanceTo(shipPos);
   if(d<bestDist){bestDist=d;bestPos=sample.position;}
  }

  if(!bestPos||bestDist>620)return;
  const closeness=1-n(bestDist/620,0,1);
  const interval=Math.max(0.24,1.25-closeness*0.95);
  const now=this.ctx.currentTime;
  if(now-this.lastSonar<interval)return;
  this.lastSonar=now;

  const vol=0.03+closeness*0.11;
  this.toneSpatial(game,bestPos,880+closeness*340,.085,'sine',vol,120,0,700);
 }

 // Zumbido / pulso alienígena continuo para los OVNIs más cercanos
 syncUfoProximity(game,active){
  if(!this.ctx)return;
  const t=this.ctx.currentTime;
  const shipPos=game?.ship?.group?.position;
  const enemies=game?.combat?.enemies;
  if(!active||this.muted||this.ctx.state!=='running'||!game||!shipPos||!Array.isArray(enemies)){
   for(const [id,node] of this.ufoNodes.entries()){
    try{node.osc.stop();node.lfo.stop();node.osc.disconnect();node.lfo.disconnect();node.gain.disconnect();node.panner?.disconnect();}catch(e){}
    this.ufoNodes.delete(id);
   }
   return;
  }

  const maxRange=1350;
  const nearby=[];
  for(let i=0;i<enemies.length;i++){
   const foe=enemies[i];
   if(!foe?.active||!foe.mesh?.position)continue;
   const m=this._spatialMetrics(game,foe.mesh.position,maxRange);
   if(m.gain>0.01){
    nearby.push({foe,metrics:m});
   }
  }
  nearby.sort((a,b)=>a.metrics.dist-b.metrics.dist);
  const tracked=nearby.slice(0,4);
  const activeSet=new Set(tracked.map(item=>item.foe));

  for(const [foe,node] of this.ufoNodes.entries()){
   if(!activeSet.has(foe)){
    try{node.osc.stop();node.lfo.stop();node.osc.disconnect();node.lfo.disconnect();node.gain.disconnect();node.panner?.disconnect();}catch(e){}
    this.ufoNodes.delete(foe);
   }
  }

  for(let idx=0;idx<tracked.length;idx++){
   const {foe,metrics}=tracked[idx];
   const closeness=1-n(metrics.dist/maxRange,0,1);
   const baseFreq=115+closeness*160+idx*9;
   const lfoRate=2.8+closeness*7.5;
   const targetVol=0.015+closeness*closeness*0.20;

   let entry=this.ufoNodes.get(foe);
   if(!entry){
    const c=this.ctx;
    const osc=c.createOscillator();
    osc.type='sawtooth';
    osc.frequency.value=baseFreq;

    const filter=c.createBiquadFilter();
    filter.type='bandpass';
    filter.frequency.value=baseFreq*2.1;
    filter.Q.value=3.2;

    const lfo=c.createOscillator();
    lfo.type='sine';
    lfo.frequency.value=lfoRate;

    const lfoGain=c.createGain();
    lfoGain.gain.value=18+closeness*32;

    const gain=c.createGain();
    gain.gain.value=0.0001;

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    filter.connect(gain);

    let panner=null;
    if(typeof c.createStereoPanner==='function'){
     panner=c.createStereoPanner();
     panner.pan.value=metrics.pan;
     gain.connect(panner);
     panner.connect(this.groups.effects);
    }else{
     gain.connect(this.groups.effects);
    }

    osc.start(t);
    lfo.start(t);
    entry={osc,filter,lfo,lfoGain,gain,panner};
    this.ufoNodes.set(foe,entry);
   }

   entry.osc.frequency.setTargetAtTime(baseFreq,t,.08);
   entry.filter.frequency.setTargetAtTime(baseFreq*2.2,t,.08);
   entry.lfo.frequency.setTargetAtTime(lfoRate,t,.08);
   entry.lfoGain.gain.setTargetAtTime(16+closeness*34,t,.08);
   entry.gain.gain.setTargetAtTime(targetVol,t,.09);
   if(entry.panner)entry.panner.pan.setTargetAtTime(metrics.pan,t,.07);
  }
 }

 update(game,dt){
  if(!this.ctx)return;
  this.time+=Math.min(.1,dt||0);

  const cinema=window.SolarQuestCinema?.isPlaying();
  if(cinema){
   if(this.mode!=='cinema'&&this.mode!=='victory')this.mode='cinema';
  }else if(game?.started&&this.mode!=='flight')this.mode='flight';
  else if(!game?.started&&!cinema)this.mode='menu';

  const active=!!game?.started&&!game?.isPaused&&!game?.flight?.blocked&&!cinema;
  this.syncUfoProximity(game,active);
  this.syncSunAudio(game,active);
  this.syncPlanetRotationAudio(game,active);
  this.syncBeaconSonar(game,active);
  this.musicTick();

  const c=this.ctx;
  const vel=active?game.ship.velocity.length():0;
  const index=game?.flight?.driveIndex||0;
  const f=[220,700,2200,8000][index]||220;
  const frac=n(vel/f);
  const warp=active&&index===3&&vel>500;
  const pulse=1+Math.sin(this.time*18)*.035;

  this.engineGain?.gain.setTargetAtTime(active?.055+frac*.26:0,c.currentTime,.13);
  this.engineOsc?.frequency.setTargetAtTime((55+frac*88+index*17)*pulse,c.currentTime,.12);
  this.engineSub?.frequency.setTargetAtTime((27+frac*42)*pulse,c.currentTime,.12);
  this.engineFilter?.frequency.setTargetAtTime(150+frac*680+index*90,c.currentTime,.16);

  this.windGain?.gain.setTargetAtTime(warp?.095:0,c.currentTime,.16);
  this.windOsc?.frequency.setTargetAtTime(110+frac*170,c.currentTime,.1);

  this.thrusterGain?.gain.setTargetAtTime(active?frac*.085+(warp?.05:0):0,c.currentTime,.14);
  this.thrusterFilter?.frequency.setTargetAtTime(220+frac*900+(warp?700:0),c.currentTime,.14);

  if(active&&vel>40&&!game?.flight?.landing&&!game?.expansion?.dockedAt){
   if(game?.flight?.autopilot&&game?.flight?.target){
    this.flightNotice('auto-'+game.flight.target.name,`Piloto automático en curso hacia ${game.flight.target.name}`,660);
   }else if(warp){
    this.flightNotice('warp','Hiperimpulso activo. Mayor consumo de combustible',780);
   }else if(index>=1){
    const labels=['precisión','crucero','rápido','hiperimpulso'];
    this.flightNotice('mode-'+index,`Avanzando en modo ${labels[index]||'crucero'}`,540);
   }
  }

  if(warp&&!this.prevWarp)this.warp();
  this.prevWarp=warp;

  const hazard=active?game.flight.hazard?.level||0:0;
  const hull=active?game.ship.integrity:100;
  if(active&&(hazard>=2||hull<25)&&this.time-this.lastAlarm>3.2)this.alert();
  this.prevDanger=hazard;
 }
}

const audio=new SolarQuestAudio();
window.SQAudio=audio;

const begin=()=>{
 audio.wake();
 document.removeEventListener('pointerdown',begin,true);
 document.removeEventListener('keydown',begin,true);
};
document.addEventListener('pointerdown',begin,true);
document.addEventListener('keydown',begin,true);

function setup(){
 const toggle=document.getElementById('sqAudioBtn');
 toggle?.addEventListener('click',()=>audio.toggle());
 const panel=document.getElementById('sqAudioPanel');
 const open=document.getElementById('sqAudioSettings');
 open?.addEventListener('click',()=>{
  if(!panel)return;
  panel.hidden=!panel.hidden;
  audio.ui();
 });
 document.getElementById('sqAudioClose')?.addEventListener('click',()=>{if(panel)panel.hidden=true;});
 document.getElementById('sqAudioMute')?.addEventListener('click',()=>audio.toggle());
 document.getElementById('sqAudioTest')?.addEventListener('click',()=>audio.test());
 for(let k of Object.keys(audio.level)){
  document.getElementById('sqAudio-'+k)?.addEventListener('input',e=>audio.setVolume(k,+e.target.value/100));
 }
 audio.syncUI();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});
else setup();
})();

