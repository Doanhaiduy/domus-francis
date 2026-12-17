import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  walkPhase: number;
}

export function createCharacter(): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: "#e8be9e", roughness: 0.62 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: "#5b36d6", roughness: 0.65 }); // Áo polo tím Lưu xá Phanxicô
  const collarMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.72 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.65 });
  const soleMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: "#1c1715", roughness: 0.75 });
  const bagMat = new THREE.MeshStandardMaterial({ color: "#374151", roughness: 0.7 });

  // Thân áo bo tròn
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.48, 0.22, 4, 0.06), shirtMat);
  torso.position.y = 1.03;
  torso.castShadow = true;
  body.add(torso);

  // Cổ áo + cổ trụ
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 14), skinMat);
  neck.position.y = 1.29;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.024, 10, 18), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.26;
  body.add(neck, collar);

  // Ba lô bo tròn sau lưng
  const backpack = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.34, 0.14, 4, 0.045), bagMat);
  backpack.position.set(0, 1.04, 0.15);
  backpack.castShadow = true;
  body.add(backpack);

  // Đầu tròn mượt + tóc ôm đầu
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 20, 18), skinMat);
  head.scale.set(0.95, 1.05, 0.98);
  head.position.y = 1.44;
  head.castShadow = true;
  body.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.position.set(0, 1.45, 0.01);
  hairCap.rotation.x = 0.2;
  hairCap.castShadow = true;
  const hairFront = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.05, 0.09, 3, 0.02), hairMat);
  hairFront.position.set(0, 1.54, -0.07);
  body.add(hairCap, hairFront);

  // Mắt (hướng -Z là phía trước)
  const eyeMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.3 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), eyeMat);
  eyeL.position.set(-0.048, 1.44, -0.125);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.048;
  body.add(eyeL, eyeR);

  // Tay trái & tay phải dạng capsule mượt
  const makeArm = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 1.22, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.12, 6, 12), shirtMat);
    sleeve.position.y = -0.08;
    sleeve.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.22, 6, 12), skinMat);
    forearm.position.y = -0.27;
    forearm.castShadow = true;
    g.add(sleeve, forearm);
    body.add(g);
    return g;
  };
  const leftArm = makeArm(-0.23);
  const rightArm = makeArm(0.23);

  // Chân trái & chân phải dạng capsule + giày sneaker bo tròn
  const makeLeg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.78, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.56, 6, 12), pantsMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.09, 0.23, 3, 0.03), shoeMat);
    shoe.position.set(0, -0.71, -0.035);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.025, 0.24, 2, 0.01), soleMat);
    sole.position.set(0, -0.755, -0.035);
    g.add(leg, shoe, sole);
    body.add(g);
    return g;
  };
  const leftLeg = makeLeg(-0.095);
  const rightLeg = makeLeg(0.095);

  return { root, body, leftArm, rightArm, leftLeg, rightLeg, walkPhase: 0 };
}

export function updateCharacterAnimation(rig: CharacterRig, speed: number, dt: number) {
  if (speed > 0.1) {
    rig.walkPhase += dt * Math.min(12, 4.2 + speed * 2.1);
    const swing = Math.sin(rig.walkPhase) * 0.58;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.8;
    rig.rightArm.rotation.x = swing * 0.8;
    rig.body.position.y = Math.abs(Math.sin(rig.walkPhase)) * 0.03;
    rig.body.rotation.z = Math.cos(rig.walkPhase) * 0.025;
  } else {
    const k = Math.min(1, dt * 10);
    rig.leftLeg.rotation.x *= 1 - k;
    rig.rightLeg.rotation.x *= 1 - k;
    rig.leftArm.rotation.x *= 1 - k;
    rig.rightArm.rotation.x *= 1 - k;
    rig.body.position.y *= 1 - k;
    rig.body.rotation.z *= 1 - k;
  }
}
