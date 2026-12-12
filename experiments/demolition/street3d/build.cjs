// Run from experiments/demolition with packages installed under .local/physics.
const path=require('node:path'), fs=require('node:fs');
const base=path.resolve(__dirname,'../.local/physics/node_modules');
const esbuild=require(path.join(base,'esbuild'));
esbuild.buildSync({
  stdin:{contents:`
    import R from '@dimforge/rapier3d-compat';
    import {Scene, Color, Fog, PerspectiveCamera, WebGLRenderer, PCFSoftShadowMap,
      HemisphereLight, DirectionalLight, MeshStandardMaterial, MeshBasicMaterial,
      BoxGeometry, CylinderGeometry, SphereGeometry, Group, Mesh, Matrix4,
      Vector3, Quaternion, InstancedMesh, CanvasTexture, SRGBColorSpace,
      PlaneGeometry, DoubleSide, Object3D, IcosahedronGeometry} from 'three';
    globalThis.StreetKit={R,Scene,Color,Fog,PerspectiveCamera,WebGLRenderer,PCFSoftShadowMap,
      HemisphereLight,DirectionalLight,MeshStandardMaterial,MeshBasicMaterial,
      BoxGeometry,CylinderGeometry,SphereGeometry,Group,Mesh,Matrix4,
      Vector3,Quaternion,InstancedMesh,CanvasTexture,SRGBColorSpace,
      PlaneGeometry,DoubleSide,Object3D,IcosahedronGeometry};
  `,resolveDir:__dirname},
  nodePaths:[base], bundle:true, minify:true, format:'iife',platform:'browser',
  outfile:path.join(__dirname,'kit.min.js'),legalComments:'none',
  banner:{js:'/* three 0.170.0 (MIT), Rapier JS 0.17.3 (Apache-2.0). Bundled and minified. See THREE-LICENSE and APACHE-2.0. */'}
});
// Remove trailing spaces from embedded shader lines for the repository checks.
const out=path.join(__dirname,'kit.min.js');
fs.writeFileSync(out,fs.readFileSync(out,'utf8').replace(/[ \t]+$/gm,''));
fs.copyFileSync(path.join(base,'three/LICENSE'),path.join(__dirname,'THREE-LICENSE'));
