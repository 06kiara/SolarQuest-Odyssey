/**
 * Carga Three.js r169 por ESM, con servidores alternativos para evitar fallos
 * de red/CDN. La aplicación usa solamente símbolos reexportados aquí.
 * Three.js © 2010–2024 Three.js Authors, licencia MIT.
 */
const sources=[
  'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js',
  'https://unpkg.com/three@0.169.0/build/three.module.js',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.169.0/three.module.min.js'
];
let engine=null;
const failures=[];
for(const url of sources){
  try{
    const candidate=await import(url);
    if(candidate.Scene&&candidate.WebGLRenderer){engine=candidate;break;}
    throw new Error('Archivo descargado no es un módulo Three.js válido');
  }catch(error){failures.push(`${new URL(url).host}: ${error.message}`);}
}
if(!engine)throw new Error('No se pudo cargar Three.js. Verifica tu conexión a Internet y prueba con Live Server. '+failures.join(' | '));
export const ACESFilmicToneMapping=engine.ACESFilmicToneMapping;
export const AdditiveBlending=engine.AdditiveBlending;
export const AmbientLight=engine.AmbientLight;
export const BoxGeometry=engine.BoxGeometry;
export const BufferAttribute=engine.BufferAttribute;
export const BufferGeometry=engine.BufferGeometry;
export const CanvasTexture=engine.CanvasTexture;
export const Clock=engine.Clock;
export const Color=engine.Color;
export const ConeGeometry=engine.ConeGeometry;
export const CylinderGeometry=engine.CylinderGeometry;
export const DoubleSide=engine.DoubleSide;
export const Group=engine.Group;
export const Line=engine.Line;
export const LineSegments=engine.LineSegments;
export const LineBasicMaterial=engine.LineBasicMaterial;
export const MathUtils=engine.MathUtils;
export const Matrix4=engine.Matrix4;
export const Mesh=engine.Mesh;
export const MeshBasicMaterial=engine.MeshBasicMaterial;
export const MeshStandardMaterial=engine.MeshStandardMaterial;
export const PerspectiveCamera=engine.PerspectiveCamera;
export const PointLight=engine.PointLight;
export const Points=engine.Points;
export const PointsMaterial=engine.PointsMaterial;
export const Quaternion=engine.Quaternion;
export const RingGeometry=engine.RingGeometry;
export const SRGBColorSpace=engine.SRGBColorSpace;
export const Scene=engine.Scene;
export const SphereGeometry=engine.SphereGeometry;
export const Sprite=engine.Sprite;
export const SpriteMaterial=engine.SpriteMaterial;
export const TextureLoader=engine.TextureLoader;
export const Vector3=engine.Vector3;
export const WebGLRenderer=engine.WebGLRenderer;
