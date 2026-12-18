import React,{Suspense,useMemo} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useCurrentFrame,useVideoConfig,staticFile} from 'remotion';
import {useThree,useLoader} from '@react-three/fiber';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {seeded} from '../effects/index.tsx';
import {vertexShader,flameFragment} from '../shaders/index.ts';
import {sceneTime} from '../timeline/index.ts';import type {Scene,Project} from '../timeline/index.ts';
function Model({src}:{src:string}){const g=useLoader(GLTFLoader,src);return <primitive object={g.scene.clone()} scale={1.4}/>}
function Astronaut({time}:{time:number}){const swing=Math.sin(time*4)*.25;return <group position={[0,-.7,0]} rotation={[0,.25,0]}><mesh position={[0,1,0]}><capsuleGeometry args={[.34,.55,6,16]}/><meshStandardMaterial color="#d9dde1" roughness={.8}/></mesh><mesh position={[0,1.66,0]}><sphereGeometry args={[.32,24,24]}/><meshStandardMaterial color="#bbc8d1" metalness={.6} roughness={.25}/></mesh><mesh position={[0,1.66,.17]} scale={[1,.72,.6]}><sphereGeometry args={[.28,24,24]}/><meshStandardMaterial color="#a68c4c" metalness={.9}/></mesh>{[-1,1].map((side,i)=><group key={i} position={[side*.44,1.14,0]} rotation={[swing*side,0,side*.2]}><mesh position={[0,-.28,0]}><capsuleGeometry args={[.12,.38,6,12]}/><meshStandardMaterial color="#e0e3e8"/></mesh></group>)}{[-1,1].map(side=><group key={side} position={[side*.19,.64,0]} rotation={[swing*side,0,0]}><mesh position={[0,-.32,0]}><capsuleGeometry args={[.15,.48,6,12]}/><meshStandardMaterial color="#c9cfd4"/></mesh></group>)}<mesh position={[0,1,-.35]}><boxGeometry args={[.66,.75,.3]}/><meshStandardMaterial color="#c9c9c9"/></mesh></group>}
function Space({scene,project}:{scene:Scene;project:Project}){
 const f=useCurrentFrame(),{fps}=useVideoConfig(),t=sceneTime(f,fps,scene);const {camera}=useThree();
 const mode=String(scene.params.mode||'orbit');
 if(camera instanceof THREE.PerspectiveCamera){camera.fov=scene.direction?.lens??42;camera.updateProjectionMatrix()}
 camera.position.set(mode==='surface'?3.8+Math.sin(t*.25)*.6:0,mode==='surface'?2.2:1,mode==='surface'?6.4:7.5);camera.lookAt(0,mode==='surface'?.6:0,0);
 const stars=useMemo(()=>{let p=[];for(let i=0;i<350;i++){const a=seeded(i+50)*Math.PI*2,z=seeded(i+600)*2-1,r=30;p.push(Math.cos(a)*Math.sqrt(1-z*z)*r,z*r,Math.sin(a)*Math.sqrt(1-z*z)*r)}return new Float32Array(p)},[]);
 const lunarGeo=useMemo(()=>{let g=new THREE.SphereGeometry(1.35,64,48);let a=g.attributes.position;let cols=[];for(let i=0;i<a.count;i++){const n=seeded(i*7);let c=.34+.23*n;cols.push(c,c*1.02,c*1.05)}g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));return g},[]);
 const floorGeo=useMemo(()=>{let g=new THREE.PlaneGeometry(40,40,70,70),a=g.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,(seeded(i*9)-.5)*.17);g.computeVertexNormals();return g},[]);
 const model=typeof scene.params.modelAsset==='string'?project.assets.find(a=>a.id===scene.params.modelAsset):undefined;
 return <>
 <color attach="background" args={['#03060e']}/><ambientLight intensity={.35}/><directionalLight position={[-4,6,4]} intensity={3.4*(scene.direction?.light??1)} castShadow />
 <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[stars,3]}/></bufferGeometry><pointsMaterial color="#c4d8ff" size={.025} sizeAttenuation/></points>
 {mode==='surface'?<><mesh geometry={floorGeo} rotation={[-Math.PI/2,0,0]} position={[0,-.7,0]} receiveShadow><meshStandardMaterial color="#6e7074" roughness={1}/></mesh><Astronaut time={t}/><mesh position={[-4,3,-12]}><sphereGeometry args={[1.2,32,24]}/><meshStandardMaterial color="#477abe"/></mesh></>:<>
 <mesh geometry={lunarGeo} position={[-1.7,0,0]} rotation={[.1,t*.07,0]}><meshStandardMaterial vertexColors roughness={.95}/></mesh>
 <mesh position={[2.1,.65,-2.2]} rotation={[0,t*.15,0]}><sphereGeometry args={[.94,32,24]}/><meshStandardMaterial color="#2265a2" roughness={.7}/></mesh>
 <group position={[.1+Math.sin(t*.6)*.6,-.65+Math.cos(t*.4)*.28,1]} rotation={[.15,.6+t*.13,.25]}>{model?<Suspense fallback={null}><Model src={(/^https?:/.test(model.path)?model.path:staticFile(model.path))}/></Suspense>:<><mesh><cylinderGeometry args={[.28,.42,.55,12]}/><meshStandardMaterial color="#c8c2a5" metalness={.65} roughness={.45}/></mesh><mesh position={[0,.44,0]}><coneGeometry args={[.28,.36,12]}/><meshStandardMaterial color="#eeeee5" metalness={.4}/></mesh><mesh position={[0,-.38,0]}><cylinderGeometry args={[.13,.23,.3,12]}/><meshStandardMaterial color="#9b9ca4" metalness={.8}/></mesh><group position={[1.05+Math.min(t*.06,.38),-.32,-.15]} rotation={[.12,-.2,.18]}><mesh position={[0,.16,0]}><boxGeometry args={[.46,.42,.42]}/><meshStandardMaterial color="#c4c8ce" roughness={.6}/></mesh><mesh position={[0,-.13,0]}><cylinderGeometry args={[.43,.43,.26,8]}/><meshStandardMaterial color="#b88f35" metalness={.76} roughness={.44}/></mesh>{[0,1,2,3].map(i=><group key={i} rotation={[0,Math.PI/4+i*Math.PI/2,0]}><mesh position={[.43,-.24,0]} rotation={[0,0,-.63]}><cylinderGeometry args={[.024,.024,.55,8]}/><meshStandardMaterial color="#cccaca" metalness={.7}/></mesh><mesh position={[.61,-.47,0]}><cylinderGeometry args={[.09,.09,.025,12]}/><meshStandardMaterial color="#c8aa66"/></mesh></group>)}</group>{scene.params.flame===true&&<mesh position={[0,-.75,0]} rotation={[0,0,Math.PI]}><planeGeometry args={[.7,.9]}/><shaderMaterial vertexShader={vertexShader} fragmentShader={flameFragment} transparent depthWrite={false} uniforms={{uTime:{value:t}}}/></mesh>}</>}</group></>}
 </>;
}
export const ThreeScene=({scene,project}:{scene:Scene,project:Project})=>{const {width,height}=useVideoConfig();return <ThreeCanvas width={width} height={height} camera={{fov:42,position:[0,1,7.5]}} shadows gl={{antialias:true,alpha:false}}><Space scene={scene} project={project}/></ThreeCanvas>};
