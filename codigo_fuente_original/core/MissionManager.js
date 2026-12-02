/** La misión se valida por proximidad real de la nave, nunca por selección en el mapa. */
export const MISSION_DEFINITIONS=Object.freeze([
  {title:'PRIMER VUELO',description:'Recorre al menos 180 unidades pilotando tu nave espacial.',points:100,goal:1,progress:(s)=>Math.min(1,Math.floor(s.distance/180))},
  {title:'RUMBO A MARTE',description:'Viaja hasta Marte y entra en su zona de exploración.',points:250,goal:1,progress:(s)=>Number(s.visited.has('Marte'))},
  {title:'EL GIGANTE GASEOSO',description:'Explora Júpiter aproximándote a su atmósfera.',points:300,goal:1,progress:(s)=>Number(s.visited.has('Júpiter'))},
  {title:'LOS ANILLOS DE SATURNO',description:'Acércate a Saturno para observar sus anillos.',points:350,goal:1,progress:(s)=>Number(s.visited.has('Saturno'))},
  {title:'EXPLORACIÓN EXTERIOR',description:'Visita Urano y Neptuno.',points:500,goal:2,progress:(s)=>Number(s.visited.has('Urano'))+Number(s.visited.has('Neptuno'))},
  {title:'MAESTRO DEL SISTEMA SOLAR',description:'Visita físicamente los ocho planetas del sistema solar.',points:1000,goal:8,progress:(s)=>s.visited.size},
]);

export class MissionManager{
  constructor(notify){this.notify=notify;this.visited=new Set();this.distance=0;this.score=0;this.index=0;this.completed=[];}
  update(ship,system){
    this.distance=ship.travelled;
    for(const body of system.bodies){
      if(!this.visited.has(body.name)&&ship.group.position.distanceTo(body.mesh.position)<=body.getVisitRadius()){
        this.visited.add(body.name);this.notify(`PLANETA EXPLORADO: ${body.name.toUpperCase()}`);
      }
    }
    // Una etapa puede estar satisfecha por un viaje anterior. Se registran sin duplicados.
    while(this.index<MISSION_DEFINITIONS.length){
      const m=MISSION_DEFINITIONS[this.index];
      if(m.progress(this)<m.goal)break;
      this.completed.push(m.title);this.score+=m.points;this.index++;
      this.notify(`MISIÓN COMPLETADA: ${m.title} (+${m.points} PTS)`);
    }
  }
  getCurrent(){return MISSION_DEFINITIONS[this.index]||null;}
  getProgress(){const m=this.getCurrent();return m?m.progress(this):8;}
}
