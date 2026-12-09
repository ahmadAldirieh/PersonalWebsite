// Loads three.js and the enclosure model only when the visitor asks for it.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { DRACOLoader } from './vendor/three/DRACOLoader.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const host = document.getElementById('enc3d') || document.getElementById('viewer');
const stage = document.getElementById('v-stage');
const bar = document.getElementById('v-bar');
const note = document.getElementById('v-note');
const SRC = host.dataset.src;

let renderer, scene, camera, controls, groups = {}, raf = 0, radius = 1000;

function setNote(t){ note.textContent = t; }

function build(gltf){
  gltf.scene.rotation.x = -Math.PI / 2;               // EPLAN Z-up -> three Y-up
  gltf.scene.updateMatrixWorld(true);                 // rotate first, then measure
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  gltf.scene.position.sub(mid);                       // centre on the origin

  // colours and materials are left exactly as exported - no tinting
  gltf.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  for (const n of ['body','doors','covers','walls','roof']){
    const g = gltf.scene.getObjectByName(n);
    if (g) groups[n] = g;
  }
  scene.add(gltf.scene);

  radius = size.length() / 2;                        // bounding sphere
  camera.near = radius / 40; camera.far = radius * 20;
  controls.minDistance = radius * 0.3;
  controls.maxDistance = radius * 5;
  frameModel();

  bar.hidden = false;
  setNote(host.dataset.dims ||
    (size.x.toFixed(0)+' x '+size.y.toFixed(0)+' x '+size.z.toFixed(0)+' mm'));
}

function loop(){ raf = requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); }

function resize(){
  const r = stage.getBoundingClientRect();
  if(!r.width || !r.height) return;
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  camera.updateProjectionMatrix();
}

export function start(){
  renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance',
    preserveDrawingBuffer:true, logarithmicDepthBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  camera = new THREE.PerspectiveCamera(42, 1, 1, 100000);

  // plain white light, so parts render in their exported colours
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc8c8c8, 2.0));
  const key  = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(1, 1.4, 1);   scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.9); fill.position.set(-1, 0.6, -1); scene.add(fill);
  const top  = new THREE.DirectionalLight(0xffffff, 0.5); top.position.set(0, 1, 0);      scene.add(top);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.8; controls.panSpeed = 0.7;

  resize();
  new ResizeObserver(resize).observe(stage);

  const draco = new DRACOLoader().setDecoderPath('./vendor/three/draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);

  setNote('loading model...');
  loader.load(SRC,
    g => { build(g); draco.dispose(); loop(); },
    e => { if(e.total) setNote('loading ' + Math.round(e.loaded / e.total * 100) + '%'); },
    err => { setNote('could not load the model'); console.error(err); }
  );
}

export function toggle(name, on){
  if (groups[name]) groups[name].visible = on;
}
// three-quarter view, far enough back that the whole cabinet fits with margin
function frameModel(){
  const fov = camera.fov * Math.PI / 180;
  const fitH = radius / Math.sin(fov / 2);
  const fitW = radius / Math.sin(Math.atan(Math.tan(fov / 2) * camera.aspect));
  const d = Math.max(fitH, fitW) * 0.86;   // the sphere overstates a flat cabinet
  const dir = new THREE.Vector3(0.78, 0.42, 0.95).normalize();
  camera.position.copy(dir.multiplyScalar(d));
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.update();
}

export function reset(){ if (controls) frameModel(); }
