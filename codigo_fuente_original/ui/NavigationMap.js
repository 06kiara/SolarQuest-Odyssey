import {PLANET_DATA} from '../entities/SolarSystem.js';

const COLORS={Mercurio:'#b0aaa1',Venus:'#e6bc75',Tierra:'#58aafa',Marte:'#e18459',Júpiter:'#ddb58a',Saturno:'#ead4a0',Urano:'#72e4ea',Neptuno:'#647ff3'};

export class NavigationMap{
  constructor(game){
    this.game=game;this.panel=document.getElementById('mapPanel');
    this.canvas=document.getElementById('mapCanvas');this.ctx=this.canvas.getContext('2d');
    this.dest=document.getElementById('mapDestination');this.distance=document.getElementById('mapDistance');
    this.markerPositions=[];this.timer=0;this.opened=false;
    const list=document.getElementById('planetButtons');
    for(const data of PLANET_DATA){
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
    this.distance.textContent=target?`${Math.round(target.mesh.position.distanceTo(this.game.ship.group.position)).toLocaleString('es-PE')} unidades de distancia`:'Selecciona un planeta';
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
    const projectedRadius=distance=>Math.sqrt(distance/57000)*max;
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
    const ship=this.game.ship.group.position;
    let r=projectedRadius(Math.hypot(ship.x,ship.z));
    r=Math.min(max*1.07,r);
    const a=Math.atan2(ship.z,ship.x),sx=r*Math.cos(a),sy=r*Math.sin(a);
    if(this.game.flight.target){
      const target=this.game.flight.target;
      const tx=projectedRadius(target.distance)*Math.cos(target.angle);
      const ty=projectedRadius(target.distance)*Math.sin(target.angle);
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
    ctx.textAlign='left';ctx.font='bold 13px Rajdhani,Arial';ctx.fillStyle='#95efff';ctx.fillText('SQ-01',sx+12,sy+4);
    ctx.restore();
  }
}
