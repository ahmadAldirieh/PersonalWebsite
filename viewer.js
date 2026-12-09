// Loads three.js and the enclosure model only when the visitor asks for it.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';
import { DRACOLoader } from './vendor/three/DRACOLoader.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const host = document.getElementById('viewer');
const stage = document.getElementById('v-stage');
const bar = document.getElementById('v-bar');
const note = document.getElementById('v-note');
const SRC = host.dataset.src;

const ACCENT = 0x00ff88;
let renderer, scene, camera, controls, groups = {}, raf = 0;

function setNote(t){ note.textContent = t; }

function build(gltf){
  gltf.scene.rotation.x = -Math.PI / 2;               // EPLAN Z-up -> three Y-up
  gltf.scene.updateMatrixWorld(true);                 // rotate first, then measure
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const mid = box.getCenter(new THREE.Vector3());
  gltf.scene.position.sub(mid);                       // centre on the origin

  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    const m = o.material;
    if (m && m.color) { m.metalness = 0.15; m.roughness = 0.7; }
  });
  for (const n of ['body','doors','covers']){
    const g = gltf.scene.getObjectByName(n);
    if (g) groups[n] = g;
  }
  scene.add(gltf.scene);

  const radius = Math.max(size.x, size.y, size.z);
  camera.position.set(radius * 0.9, radius * 0.55, radius * 1.1);
  camera.near = radius / 200; camera.far = radius * 20; camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0);
  controls.minDistance = radius * 0.25;
  controls.maxDistance = radius * 4;
  controls.update();

  bar.hidden = false;
  setNote(size.x.toFixed(0) + ' x ' + size.y.toFixed(0) + ' x ' + size.z.toFixed(0) + ' mm');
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
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 1, 100000);

  scene.add(new THREE.HemisphereLight(0xbfffe0, 0x05140d, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(1, 1.4, 1); scene.add(key);
  const rim = new THREE.DirectionalLight(ACCENT, 1.1); rim.position.set(-1.2, 0.4, -1); scene.add(rim);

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
export function reset(){
  if(!controls) return;
  const d = controls.getDistance();
  camera.position.set(d*0.6, d*0.4, d*0.7);
  controls.target.set(0,0,0); controls.update();
}
