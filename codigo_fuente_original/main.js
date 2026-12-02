import * as THREE from './vendor/three-loader.js';
import {SceneManager} from './core/SceneManager.js';
import {SolarSystem} from './entities/SolarSystem.js';
import {Spaceship} from './entities/Spaceship.js';
import {FlightControls} from './controls/FlightControls.js';
import {FlightCamera} from './controls/FlightCamera.js';
import {GameManager} from './core/GameManager.js';

const clock=new THREE.Clock();
const scene=new SceneManager(document.getElementById('viewport'));
const system=new SolarSystem(scene.scene);
const ship=new Spaceship(scene.scene);
let game=null;
const flight=new FlightControls(ship,scene.renderer.domElement,system,(message)=>game?.toast(message));
flight.resetNearEarth();
const camera=new FlightCamera(scene.camera,ship);
game=new GameManager(scene,system,ship,flight,camera);
camera.update(.016);

// Punto de diagnóstico accesible desde la consola para comprobar controles, misiones y viajes.
window.SolarQuest={game,scene,system,ship,flight,camera,version:'2.0.0'};

let crashed=false;
function loop(){
  if(crashed)return;
  requestAnimationFrame(loop);
  const dt=clock.getDelta();
  try {game.update(dt);scene.render();}
  catch(error){crashed=true;console.error('Error durante SolarQuest',error);game.flight.enabled=false;document.getElementById('fatalError').classList.remove('hidden');document.getElementById('errorMessage').textContent=error.message;}
}
loop();
