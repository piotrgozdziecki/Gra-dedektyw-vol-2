import * as THREE from 'three';
import type { NoirPropId } from './noir-engine-bus';
import { createSmokePlumeMaterial, createVolumetricConeMaterial } from './noir-shaders';

export interface DeskPropsRefs {
  lampShadePivot: THREE.Group;
  lampChain: THREE.Group;
  volumetricMat: THREE.ShaderMaterial;
  reelLeft: THREE.Group;
  reelRight: THREE.Group;
  vuNeedle: THREE.Mesh;
  recLedMat: THREE.MeshStandardMaterial;
  gavelGroup: THREE.Group;
  gavelMallet: THREE.Group;
  phoneGroup: THREE.Group;
  phoneHandset: THREE.Group;
  phoneDialRing: THREE.Mesh;
  clockGroup: THREE.Group;
  clockMinuteHand: THREE.Mesh;
  clockSecondHand: THREE.Mesh;
  tumblerGroup: THREE.Group;
  tumblerLiquid: THREE.Mesh;
  tumblerIce: THREE.Mesh;
  magGroup: THREE.Group;
  folderStack: THREE.Group;
  penGroup: THREE.Group;
  folderFlap: THREE.Mesh;
  boardGroup: THREE.Group;
  smokeMat: THREE.ShaderMaterial;
  threadMat: THREE.MeshStandardMaterial;
  lampShadeMat: THREE.MeshPhysicalMaterial;
  bulbMat: THREE.MeshStandardMaterial;
  interactiveGroups: THREE.Group[];
}

export interface DeskMaterialPalette {
  deskMat: THREE.MeshStandardMaterial;
  blotterMat: THREE.MeshStandardMaterial;
  corkMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshPhysicalMaterial;
  darkMetalMat: THREE.MeshStandardMaterial;
  paperMat: THREE.MeshStandardMaterial;
  folderMat: THREE.MeshStandardMaterial;
  crimsonMat: THREE.MeshStandardMaterial;
  lensMat: THREE.MeshPhysicalMaterial;
  porcelainMat: THREE.MeshPhysicalMaterial;
  clockDialMat: THREE.MeshStandardMaterial;
  vuMeterMat: THREE.MeshStandardMaterial;
}

export function buildNoirDeskProps(
  scene: THREE.Scene,
  mats: DeskMaterialPalette,
  initialShadeHex: number,
  initialSpotHex: number,
  isSoftwareGl: boolean,
  track: <T extends { dispose: () => void }>(res: T) => T
): DeskPropsRefs {
  const shadowFlag = !isSoftwareGl;

  // 1. Cork Evidence Board with framed walnut molding, polaroids, crimson pins & hanging red threads
  const boardGroup = new THREE.Group();
  boardGroup.position.set(1.15, 2.15, -2.72);
  const backing = new THREE.Mesh(track(new THREE.BoxGeometry(5.1, 2.55, 0.08)), mats.corkMat);
  boardGroup.add(backing);

  const frameH = track(new THREE.BoxGeometry(5.32, 0.12, 0.15));
  const frameV = track(new THREE.BoxGeometry(0.12, 2.55, 0.15));
  const fTop = new THREE.Mesh(frameH, mats.deskMat);
  fTop.position.y = 1.3;
  const fBot = new THREE.Mesh(frameH, mats.deskMat);
  fBot.position.y = -1.3;
  const fL = new THREE.Mesh(frameV, mats.deskMat);
  fL.position.x = -2.6;
  const fR = new THREE.Mesh(frameV, mats.deskMat);
  fR.position.x = 2.6;
  boardGroup.add(fTop, fBot, fL, fR);

  // Brass corner brackets
  const brGeo = track(new THREE.BoxGeometry(0.22, 0.06, 0.17));
  [[-2.52, 1.28], [2.52, 1.28], [-2.52, -1.28], [2.52, -1.28]].forEach(([bx, by]) => {
    const br = new THREE.Mesh(brGeo, mats.brassMat);
    br.position.set(bx, by, 0.01);
    boardGroup.add(br);
  });

  const pinCoords: Array<[number, number]> = [
    [-1.75, 0.66],
    [-0.45, 0.78],
    [0.85, 0.56],
    [1.92, 0.72],
    [-1.12, -0.52],
    [0.32, -0.6],
    [1.62, -0.46],
  ];
  const cardGeo = track(new THREE.BoxGeometry(0.68, 0.84, 0.02));
  const pinGeo = track(new THREE.SphereGeometry(0.052, 10, 10));
  pinCoords.forEach(([px, py], idx) => {
    const card = new THREE.Mesh(cardGeo, idx % 3 === 0 ? mats.folderMat : mats.paperMat);
    card.position.set(px, py - 0.34, 0.052 + idx * 0.002);
    card.rotation.z = ((idx % 5) - 2) * 0.065;
    boardGroup.add(card);

    const pin = new THREE.Mesh(pinGeo, mats.crimsonMat);
    pin.position.set(px, py, 0.078);
    boardGroup.add(pin);
  });

  const threadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.75,
      roughness: 0.45,
    })
  );
  const threadPairs: Array<[number, number]> = [
    [0, 1], [1, 2], [0, 4], [4, 5], [2, 5], [2, 3], [5, 6], [1, 5],
  ];
  threadPairs.forEach(([a, b], idx) => {
    const [ax, ay] = pinCoords[a];
    const [bx, by] = pinCoords[b];
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ax, ay, 0.098),
      new THREE.Vector3((ax + bx) * 0.5, (ay + by) * 0.5 - 0.16 - (idx % 2) * 0.08, 0.18),
      new THREE.Vector3(bx, by, 0.098)
    );
    const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 14, 0.011, 6, false)), threadMat);
    boardGroup.add(tube);
  });
  scene.add(boardGroup);

  // 2. Articulated Banker's Brass Lamp (8 parts + Fresnel GLSL volumetric light cone)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-0.35, 0.03, -0.78);

  const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.46, 0.11, 28)), mats.brassMat);
  lampBase.position.y = 0.055;
  lampBase.castShadow = shadowFlag;

  const baseStep = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.34, 0.07, 24)), mats.darkMetalMat);
  baseStep.position.y = 0.135;

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.17, 0),
    new THREE.Vector3(-0.08, 1.18, -0.04),
    new THREE.Vector3(0.08, 1.92, 0.14),
    new THREE.Vector3(0.32, 2.08, 0.24),
  ]);
  const arm = new THREE.Mesh(track(new THREE.TubeGeometry(armCurve, 22, 0.04, 12, false)), mats.brassMat);
  arm.castShadow = shadowFlag;

  const lampShadeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: initialShadeHex,
      roughness: 0.16,
      metalness: 0.1,
      clearcoat: 1.0,
      emissive: new THREE.Color(initialShadeHex),
      emissiveIntensity: 0.65,
    })
  );
  const bulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffd07a,
      emissiveIntensity: 2.8,
      roughness: 0.15,
    })
  );

  const lampShadePivot = new THREE.Group();
  lampShadePivot.position.set(0.36, 2.04, 0.26);
  lampShadePivot.rotation.set(0.22, 0.28, -0.18);

  const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 14, 12)), bulbMat);
  bulb.position.y = -0.02;

  const shade = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.56, 0.34, 28, 1, true)), lampShadeMat);
  const shadeCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 24)), mats.brassMat);
  shadeCap.position.y = 0.175;
  const shadeRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.56, 0.02, 10, 32)), mats.brassMat);
  shadeRim.rotation.x = Math.PI / 2;
  shadeRim.position.y = -0.17;
  const lampChain = new THREE.Group();
  lampChain.position.set(0.18, -0.05, 0.08);
  const pullChain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6)), mats.brassMat);
  pullChain.position.set(0, -0.21, 0);
  const pullBead = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 10, 10)), mats.brassMat);
  pullBead.position.set(0, -0.42, 0);
  lampChain.add(pullChain, pullBead);

  const volumetricMat = track(createVolumetricConeMaterial(initialSpotHex));
  const lampBeam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 2.25, 2.75, 28, 1, true)),
    volumetricMat
  );
  lampBeam.position.set(0.16, -1.48, 0.12);
  lampBeam.renderOrder = 4;

  lampShadePivot.add(shade, shadeCap, shadeRim, bulb, lampChain, lampBeam);
  lampGroup.add(lampBase, baseStep, arm, lampShadePivot);
  scene.add(lampGroup);

  // 3. Fanned Case Dossiers & Sealed Wax Envelope
  const folderStack = new THREE.Group();
  folderStack.position.set(0.55, 0.032, 0.55);
  const f1 = new THREE.Mesh(track(new THREE.BoxGeometry(1.52, 0.05, 1.98)), mats.folderMat);
  f1.position.y = 0.025;
  f1.rotation.y = 0.16;
  f1.castShadow = shadowFlag;
  f1.receiveShadow = true;
  const f2 = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.03, 1.78)), mats.paperMat);
  f2.position.set(0.12, 0.068, -0.08);
  f2.rotation.y = -0.1;
  f2.castShadow = shadowFlag;
  const f3 = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.024, 1.6)), mats.paperMat);
  f3.position.set(-0.36, 0.052, 0.16);
  f3.rotation.y = 0.34;

  const folderFlap = f2;

  // Brass fountain pen & faceted inkwell beside the active dossier
  const inkwellBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.135, 0.12, 8)), mats.darkMetalMat);
  inkwellBase.position.set(-0.98, 0.06, -0.32);
  inkwellBase.castShadow = shadowFlag;
  const inkwellCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.075, 0.05, 16)), mats.brassMat);
  inkwellCap.position.set(-0.98, 0.145, -0.32);

  const penGroup = new THREE.Group();
  penGroup.position.set(0.24, 0.105, 0.28);
  const penBarrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 12)), mats.darkMetalMat);
  penBarrel.rotation.set(Math.PI / 2, 0, -0.52);
  penBarrel.position.set(0.08, 0, 0.14);
  const penBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 0.045, 12)), mats.brassMat);
  penBand.rotation.set(Math.PI / 2, 0, -0.52);
  penBand.position.set(0, 0, 0);
  const penNib = new THREE.Mesh(track(new THREE.ConeGeometry(0.02, 0.095, 10)), mats.brassMat);
  penNib.rotation.set(-Math.PI / 2, 0, 0.52);
  penNib.position.set(-0.12, 0, -0.2);
  penGroup.add(penBarrel, penBand, penNib);

  folderStack.add(f1, f2, f3, inkwellBase, inkwellCap, penGroup);
  scene.add(folderStack);

  const envGroup = new THREE.Group();
  envGroup.position.set(-0.78, 0.032, 1.05);
  envGroup.rotation.y = 0.28;
  const envBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.022, 0.62)), mats.folderMat);
  envBody.position.y = 0.011;
  const waxSeal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.095, 0.024, 20)), mats.crimsonMat);
  waxSeal.position.set(0, 0.028, 0.03);
  envGroup.add(envBody, waxSeal);
  scene.add(envGroup);

  // 4. Composite Reel-to-Reel Tape Recorder with glowing analog VU meter
  const recorderGroup = new THREE.Group();
  recorderGroup.position.set(2.25, 0.032, -0.12);
  recorderGroup.rotation.y = -0.4;
  const recChassis = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 0.11, 0.56)), mats.darkMetalMat);
  recChassis.position.y = 0.055;
  recChassis.castShadow = shadowFlag;
  const recPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.016, 0.48)), mats.brassMat);
  recPlate.position.y = 0.112;

  const makeReel = (x: number) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0.132, -0.04);
    const disc = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.13, 0.024, 22)), mats.darkMetalMat);
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.032, 12)), mats.brassMat);
    const spokeGeo = track(new THREE.BoxGeometry(0.22, 0.028, 0.022));
    const sp1 = new THREE.Mesh(spokeGeo, mats.brassMat);
    const sp2 = new THREE.Mesh(spokeGeo, mats.brassMat);
    sp2.rotation.y = Math.PI / 2;
    grp.add(disc, hub, sp1, sp2);
    return grp;
  };
  const reelLeft = makeReel(-0.18);
  const reelRight = makeReel(0.18);

  const vuWell = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.018, 0.11)), mats.vuMeterMat);
  vuWell.position.set(0, 0.122, 0.155);
  const vuNeedle = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.012, 0.08)), mats.crimsonMat);
  vuNeedle.position.set(0, 0.132, 0.16);

  const recLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xdc2626,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    })
  );
  const recLed = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 10, 10)), recLedMat);
  recLed.position.set(0.28, 0.126, 0.155);
  recorderGroup.add(recChassis, recPlate, reelLeft, reelRight, vuWell, vuNeedle, recLed);
  scene.add(recorderGroup);

  // 5. Detective's Magnifying Glass (4 parts)
  const magGroup = new THREE.Group();
  magGroup.position.set(1.75, 0.042, 0.96);
  magGroup.rotation.y = -0.62;
  const magRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.036, 12, 32)), mats.brassMat);
  magRim.rotation.x = Math.PI / 2;
  magRim.position.y = 0.035;
  const magLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.3, 0.024, 28)), mats.lensMat);
  magLens.position.y = 0.035;
  magLens.renderOrder = 3;
  const magCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.048, 0.12, 12)), mats.brassMat);
  magCollar.rotation.z = Math.PI / 2;
  magCollar.position.set(0.38, 0.035, 0);
  const magHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.046, 0.062, 0.64, 14)), mats.deskMat);
  magHandle.rotation.z = Math.PI / 2;
  magHandle.position.set(0.75, 0.042, 0);
  magGroup.add(magRim, magLens, magCollar, magHandle);
  scene.add(magGroup);

  // 6. Steaming Porcelain Espresso Cup with GLSL Rising Smoke Plume
  const cupGroup = new THREE.Group();
  cupGroup.position.set(0.95, 0.032, -0.58);
  const saucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.17, 0.03, 24)), mats.porcelainMat);
  saucer.position.y = 0.015;
  const cupBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.1, 0.2, 22)), mats.porcelainMat);
  cupBody.position.y = 0.125;
  cupBody.castShadow = shadowFlag;
  const coffee = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.126, 0.126, 0.012, 20)),
    track(new THREE.MeshStandardMaterial({ color: 0x160c07, roughness: 0.15, metalness: 0.1 }))
  );
  coffee.position.y = 0.22;
  const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.055, 0.015, 8, 16)), mats.porcelainMat);
  handle.position.set(0.14, 0.13, 0);
  const smokeMat = track(createSmokePlumeMaterial(0xe7dfd3));
  const plumeGeo = track(new THREE.PlaneGeometry(0.28, 0.92, 6, 12));
  const p1 = new THREE.Mesh(plumeGeo, smokeMat);
  p1.position.set(0, 0.68, 0);
  p1.renderOrder = 5;
  const p2 = new THREE.Mesh(plumeGeo, smokeMat);
  p2.position.set(0, 0.68, 0);
  p2.rotation.y = Math.PI / 2;
  p2.renderOrder = 5;
  cupGroup.add(saucer, cupBody, coffee, handle, p1, p2);
  scene.add(cupGroup);

  // 7. Courtroom Gavel & Sound Block (glides into spotlight on 'court' / 'solo_werdykt')
  const gavelGroup = new THREE.Group();
  gavelGroup.position.set(2.9, 0.032, -0.78);
  gavelGroup.rotation.y = 0.36;
  const soundBlock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.36, 0.085, 24)), mats.deskMat);
  soundBlock.position.y = 0.042;
  const gavelMallet = new THREE.Group();
  gavelMallet.position.set(0, 0, 0);
  const gavelHead = new THREE.Mesh(track(new THREE.CylinderGeometry(0.105, 0.105, 0.4, 18)), mats.deskMat);
  gavelHead.rotation.x = Math.PI / 2;
  gavelHead.position.set(-0.08, 0.19, 0);
  const gavelBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.112, 0.112, 0.045, 18)), mats.brassMat);
  gavelBand.rotation.x = Math.PI / 2;
  gavelBand.position.set(-0.08, 0.19, 0);
  const gavelHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.038, 0.68, 12)), mats.deskMat);
  gavelHandle.rotation.z = Math.PI / 2;
  gavelHandle.position.set(0.26, 0.155, 0);
  gavelMallet.add(gavelHead, gavelBand, gavelHandle);
  gavelGroup.add(soundBlock, gavelMallet);
  scene.add(gavelGroup);

  // 8. Vintage Rotary Desk Telephone (rings gently under high tension)
  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(-1.95, 0.032, 0.34);
  phoneGroup.rotation.y = 0.42;
  const phoneBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.16, 0.62)), mats.darkMetalMat);
  phoneBase.position.y = 0.08;
  phoneBase.castShadow = shadowFlag;
  const phoneSlope = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.14, 0.42)), mats.darkMetalMat);
  phoneSlope.position.set(0, 0.18, 0.05);
  phoneSlope.rotation.x = 0.35;
  const dialRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.145, 0.024, 10, 24)), mats.brassMat);
  dialRing.position.set(0, 0.215, 0.23);
  dialRing.rotation.x = -Math.PI / 2 + 0.45;
  const dialFace = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.135, 0.014, 22)), mats.paperMat);
  dialFace.position.set(0, 0.205, 0.22);
  dialFace.rotation.x = 0.45;
  const cradleL = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.12, 0.14)), mats.brassMat);
  cradleL.position.set(-0.2, 0.24, -0.14);
  const cradleR = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.12, 0.14)), mats.brassMat);
  cradleR.position.set(0.2, 0.24, -0.14);

  const phoneHandset = new THREE.Group();
  phoneHandset.position.set(0, 0.31, -0.14);
  const hsBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.044, 0.64, 12)), mats.darkMetalMat);
  hsBar.rotation.z = Math.PI / 2;
  const hsBellL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.055, 0.12, 16)), mats.darkMetalMat);
  hsBellL.position.set(-0.31, -0.02, 0);
  hsBellL.rotation.z = -0.35;
  const hsBellR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.055, 0.12, 16)), mats.darkMetalMat);
  hsBellR.position.set(0.31, -0.02, 0);
  hsBellR.rotation.z = 0.35;
  phoneHandset.add(hsBar, hsBellL, hsBellR);
  phoneGroup.add(phoneBase, phoneSlope, dialRing, dialFace, cradleL, cradleR, phoneHandset);
  scene.add(phoneGroup);

  // 9. Twin-Bell Brass Desk Alarm Clock (live sweeping minute & second hands)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-1.38, 0.032, -1.06);
  clockGroup.rotation.y = 0.48;
  const clockCase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 24)), mats.brassMat);
  clockCase.rotation.x = Math.PI / 2;
  clockCase.position.y = 0.26;
  clockCase.castShadow = shadowFlag;
  const clockFace = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.205, 0.205, 0.016, 24)),
    mats.clockDialMat
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 0.26, 0.068);
  const bellGeo = track(new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58));
  const bellL = new THREE.Mesh(bellGeo, mats.brassMat);
  bellL.position.set(-0.17, 0.48, 0);
  bellL.rotation.z = 0.52;
  const bellR = new THREE.Mesh(bellGeo, mats.brassMat);
  bellR.position.set(0.17, 0.48, 0);
  bellR.rotation.z = -0.52;
  const footGeo = track(new THREE.CylinderGeometry(0.025, 0.032, 0.08, 10));
  const footL = new THREE.Mesh(footGeo, mats.brassMat);
  footL.position.set(-0.14, 0.04, 0);
  footL.rotation.z = 0.35;
  const footR = new THREE.Mesh(footGeo, mats.brassMat);
  footR.position.set(0.14, 0.04, 0);
  footR.rotation.z = -0.35;
  const handMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.4 }));
  const clockMinuteHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.13, 0.01)), handMat);
  clockMinuteHand.geometry.translate(0, 0.055, 0);
  clockMinuteHand.position.set(0, 0.26, 0.082);
  const clockSecondHand = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.155, 0.01)), mats.crimsonMat);
  clockSecondHand.geometry.translate(0, 0.068, 0);
  clockSecondHand.position.set(0, 0.26, 0.09);
  clockGroup.add(clockCase, clockFace, bellL, bellR, footL, footR, clockMinuteHand, clockSecondHand);
  scene.add(clockGroup);

  // 10. Crystal Whiskey Tumbler on leather coaster
  const tumblerGroup = new THREE.Group();
  tumblerGroup.position.set(2.58, 0.032, 0.92);
  const coaster = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.018, 22)), mats.blotterMat);
  coaster.position.y = 0.009;
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      roughness: 0.06,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 0.88,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  const whiskeyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xc26a12,
      emissive: 0x7c2d00,
      emissiveIntensity: 0.28,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    })
  );
  const tumblerGlass = new THREE.Mesh(track(new THREE.CylinderGeometry(0.165, 0.145, 0.32, 10, 1, true)), glassMat);
  tumblerGlass.position.y = 0.175;
  tumblerGlass.renderOrder = 4;
  const tumblerBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.145, 0.145, 0.045, 10)), glassMat);
  tumblerBase.position.y = 0.04;
  const liquid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.146, 0.136, 0.13, 16)), whiskeyMat);
  liquid.position.y = 0.125;
  const iceCube = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.085, 0.07, 0.085)),
    track(new THREE.MeshPhysicalMaterial({ color: 0xf1f8ff, roughness: 0.12, transparent: true, opacity: 0.62, clearcoat: 1 }))
  );
  iceCube.position.set(0.02, 0.16, -0.02);
  iceCube.rotation.set(0.28, 0.62, 0.2);
  tumblerGroup.add(coaster, tumblerBase, liquid, iceCube, tumblerGlass);
  scene.add(tumblerGroup);

  const tagProp = (grp: THREE.Group, id: NoirPropId) => {
    grp.userData.noirProp = id;
    grp.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.noirProp = id;
      }
    });
  };
  tagProp(boardGroup, 'board');
  tagProp(lampGroup, 'lamp');
  tagProp(folderStack, 'dossier');
  tagProp(recorderGroup, 'tape');
  tagProp(magGroup, 'magnifier');
  tagProp(gavelGroup, 'gavel');
  tagProp(phoneGroup, 'phone');
  tagProp(clockGroup, 'clock');
  tagProp(tumblerGroup, 'tumbler');

  return {
    lampShadePivot,
    lampChain,
    volumetricMat,
    reelLeft,
    reelRight,
    vuNeedle,
    recLedMat,
    gavelGroup,
    gavelMallet,
    phoneGroup,
    phoneHandset,
    phoneDialRing: dialRing,
    clockGroup,
    clockMinuteHand,
    clockSecondHand,
    tumblerGroup,
    tumblerLiquid: liquid,
    tumblerIce: iceCube,
    magGroup,
    folderStack,
    penGroup,
    folderFlap,
    boardGroup,
    smokeMat,
    threadMat,
    lampShadeMat,
    bulbMat,
    interactiveGroups: [
      boardGroup,
      lampGroup,
      folderStack,
      recorderGroup,
      magGroup,
      gavelGroup,
      phoneGroup,
      clockGroup,
      tumblerGroup,
    ],
  };
}
