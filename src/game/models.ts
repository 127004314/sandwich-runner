import * as THREE from 'three';
import {
  MaterialPalette,
  createAwningTexture,
  createGateSignTexture,
} from './materials';
import {
  CustomerProfile,
  GateOption,
  INGREDIENT_CATALOG,
  IngredientType,
  ObstacleType,
} from './types';

function roundedSquareShape(halfSize: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const r = Math.min(radius, halfSize * 0.45);
  s.moveTo(-halfSize + r, -halfSize);
  s.lineTo(halfSize - r, -halfSize);
  s.quadraticCurveTo(halfSize, -halfSize, halfSize, -halfSize + r);
  s.lineTo(halfSize, halfSize - r);
  s.quadraticCurveTo(halfSize, halfSize, halfSize - r, halfSize);
  s.lineTo(-halfSize + r, halfSize);
  s.quadraticCurveTo(-halfSize, halfSize, -halfSize, halfSize - r);
  s.lineTo(-halfSize, -halfSize + r);
  s.quadraticCurveTo(-halfSize, -halfSize, -halfSize + r, -halfSize);
  return s;
}

function createExtrudedRoundedSlab(
  halfSize: number,
  radius: number,
  thickness: number,
  bevel = 0.02,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(roundedSquareShape(halfSize, radius), {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createMeltedCheeseGeometry(halfSize: number, thickness: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(halfSize * 2, thickness, halfSize * 2, 14, 2, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(x) / halfSize;
    const nz = Math.abs(z) / halfSize;
    const cornerness = Math.pow(nx * nz, 1.35);
    const meltDrop = cornerness * 0.062;
    const edgeRound = Math.max(0, Math.max(nx, nz) - 0.85) * 0.025;
    pos.setXYZ(i, x, y - meltDrop - edgeRound, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createJuicyPattyGeometry(radius: number, height: number, seed = 1.2): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const pts = [
    new THREE.Vector2(0, -halfH),
    new THREE.Vector2(radius * 0.84, -halfH),
    new THREE.Vector2(radius * 0.99, -halfH * 0.45),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.98, halfH * 0.52),
    new THREE.Vector2(radius * 0.84, halfH),
    new THREE.Vector2(0, halfH),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > radius * 0.65) {
      const a = Math.atan2(z, x);
      const lump = 1 + Math.sin(a * 7 + seed) * 0.032 + Math.cos(a * 11 - seed) * 0.022;
      pos.setXYZ(i, x * lump, y + Math.sin(a * 9) * 0.006, z * lump);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createChickenCutletGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.52, -0.22);
  s.bezierCurveTo(-0.56, 0.16, -0.22, 0.44, 0.18, 0.42);
  s.bezierCurveTo(0.54, 0.38, 0.64, 0.04, 0.52, -0.24);
  s.bezierCurveTo(0.36, -0.46, -0.04, -0.42, -0.34, -0.38);
  s.bezierCurveTo(-0.48, -0.36, -0.5, -0.3, -0.52, -0.22);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.115,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.038,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedChilliGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.06, 0),
    new THREE.Vector3(-0.1, 0.02, 0.045),
    new THREE.Vector3(0.14, 0.03, 0.02),
    new THREE.Vector3(0.36, 0.09, -0.05),
  ]);
  const geo = new THREE.TubeGeometry(curve, 16, 0.078, 10, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((x + 0.34) / 0.7, 0, 1);
    const taper = 1.15 - Math.pow(t, 1.55) * 0.92;
    const center = curve.getPointAt(t);
    pos.setXYZ(
      i,
      x,
      center.y + (y - center.y) * taper,
      center.z + (z - center.z) * taper,
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedSausageGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.42, 0, -0.05),
    new THREE.Vector3(-0.14, 0, 0.035),
    new THREE.Vector3(0.14, 0, 0.035),
    new THREE.Vector3(0.42, 0, -0.05),
  ]);
  const geo = new THREE.TubeGeometry(curve, 16, 0.115, 12, false);
  geo.computeVertexNormals();
  return geo;
}

function createBreadBaseShape(halfW: number, halfD: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfW * 0.85, -halfD);
  s.lineTo(halfW * 0.85, -halfD);
  s.quadraticCurveTo(halfW * 0.96, -halfD * 0.45, halfW * 0.94, halfD * 0.25);
  s.bezierCurveTo(halfW * 1.12, halfD * 0.72, halfW * 0.72, halfD * 1.08, 0, halfD * 1.04);
  s.bezierCurveTo(-halfW * 0.72, halfD * 1.08, -halfW * 1.12, halfD * 0.72, -halfW * 0.94, halfD * 0.25);
  s.quadraticCurveTo(-halfW * 0.96, -halfD * 0.45, -halfW * 0.85, -halfD);
  return s;
}

/**
 * Aligns every child in a group so its bounding box bottom sits cleanly at y = 0
 * and stores its measured stack height in `group.userData.stackHeight`.
 */
function normalizeGroupBaseAndHeight(group: THREE.Group, nestFactor = 0.96): number {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (!box.isEmpty()) {
    const shiftY = -box.min.y;
    if (Math.abs(shiftY) > 1e-5) {
      for (const child of group.children) {
        child.position.y += shiftY;
      }
    }
    const rawHeight = Math.max(0.04, box.max.y - box.min.y);
    const stackHeight = rawHeight * nestFactor;
    group.userData.stackHeight = stackHeight;
    group.userData.rawHeight = rawHeight;
    return stackHeight;
  }
  group.userData.stackHeight = 0.08;
  group.userData.rawHeight = 0.08;
  return 0.08;
}

function createLettuceLeafGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius, radius * 0.96, 0.026, 32, 1, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    if (r > radius * 0.26) {
      const frill =
        Math.sin(angle * 8 + seed) * 0.048 +
        Math.cos(angle * 13 - seed) * 0.024;
      const radialPush = 1 + Math.sin(angle * 7 + seed) * 0.1;
      pos.setXYZ(i, x * radialPush, y + frill * (r / radius), z * radialPush);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createBaconStripGeometry(length: number, width: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(length, 0.03, width, 20, 1, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const waveY = Math.sin(x * 7.6 + seed) * 0.028;
    const waveZ = Math.cos(x * 5.2 + seed) * 0.035;
    pos.setXYZ(i, x, y + waveY, z + waveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createEggWhiteGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const pts = 24;
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r = 0.56 + Math.sin(a * 3 + 0.5) * 0.08 + Math.cos(a * 5) * 0.04;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCrinkledPickleGeometry(radius: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius, radius, height, 28, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > radius * 0.35) {
      const a = Math.atan2(z, x);
      const ridge = 1 + Math.sin(a * 14) * 0.065;
      const crinkleY = Math.sin(a * 12) * 0.008;
      pos.setXYZ(i, x * ridge, y + crinkleY, z * ridge);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createMenuPlatter(pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const board = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.1, 0.14, 32),
    pal.woodPlatterMat,
  );
  board.position.y = -0.07;
  board.receiveShadow = true;
  board.castShadow = true;
  g.add(board);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.14, 0.04, 10, 36),
    pal.chromeMat,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.03;
  g.add(rim);

  for (const hx of [-1.22, 1.22]) {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.032, 8, 16, Math.PI),
      pal.chromeMat,
    );
    handle.rotation.z = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
    handle.rotation.x = Math.PI / 2;
    handle.position.set(hx, -0.05, 0);
    g.add(handle);
  }
  return g;
}

export function createBottomBread(pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const shape = createBreadBaseShape(0.7, 0.68);

  const crustGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.042,
    bevelSize: 0.036,
    bevelSegments: 3,
    curveSegments: 14,
  });
  crustGeo.rotateX(Math.PI / 2);
  crustGeo.translate(0, 0.19, 0);
  const crust = new THREE.Mesh(crustGeo, pal.breadCrustMat);
  crust.castShadow = true;
  crust.receiveShadow = true;
  g.add(crust);

  const crumbShape = createBreadBaseShape(0.62, 0.6);
  const crumbGeo = new THREE.ExtrudeGeometry(crumbShape, {
    depth: 0.026,
    bevelEnabled: false,
    curveSegments: 12,
  });
  crumbGeo.rotateX(Math.PI / 2);
  crumbGeo.translate(0, 0.236, 0);
  const crumb = new THREE.Mesh(crumbGeo, pal.breadCrumbMat);
  crumb.receiveShadow = true;
  g.add(crumb);

  normalizeGroupBaseAndHeight(g, 0.98);
  return g;
}

export function createTopBread(pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const shape = createBreadBaseShape(0.7, 0.68);

  const crumbGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.034,
    bevelEnabled: false,
    curveSegments: 12,
  });
  crumbGeo.rotateX(Math.PI / 2);
  crumbGeo.translate(0, 0.034, 0);
  const crumb = new THREE.Mesh(crumbGeo, pal.breadCrumbMat);
  crumb.receiveShadow = true;
  g.add(crumb);

  const crustGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.105,
    bevelEnabled: true,
    bevelThickness: 0.048,
    bevelSize: 0.036,
    bevelSegments: 3,
    curveSegments: 14,
  });
  crustGeo.rotateX(Math.PI / 2);
  crustGeo.translate(0, 0.15, 0);
  const crust = new THREE.Mesh(crustGeo, pal.breadCrustMat);
  crust.castShadow = true;
  crust.receiveShadow = true;
  g.add(crust);

  // Puffy brioche crown dome blended onto top bun
  const domeGeo = new THREE.SphereGeometry(0.68, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.46);
  domeGeo.scale(1.04, 0.36, 1.0);
  const dome = new THREE.Mesh(domeGeo, pal.breadCrustMat);
  dome.position.y = 0.098;
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  // Toasted sesame seeds resting naturally across the curved brioche dome
  const seedGeo = new THREE.SphereGeometry(0.032, 7, 5);
  seedGeo.scale(1.5, 0.45, 0.8);
  for (let i = 0; i < 24; i++) {
    const angle = i * 2.39996;
    const radius = 0.08 + Math.sqrt(i / 24) * 0.48;
    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius * 0.94;
    const rNorm = Math.min(0.95, Math.hypot(sx / 0.7, sz / 0.68));
    const domeY = 0.098 + Math.sqrt(Math.max(0.05, 1 - rNorm * rNorm)) * 0.68 * 0.36;
    const seed = new THREE.Mesh(seedGeo, pal.sesameMat);
    seed.position.set(sx, domeY + 0.008, sz);
    seed.rotation.set(sz * 0.35, angle + i, -sx * 0.35);
    g.add(seed);
  }

  normalizeGroupBaseAndHeight(g, 1.0);
  return g;
}

function addBadStinkOrbs(g: THREE.Group, pal: MaterialPalette, heightOffset = 0.22): void {
  const stinkGroup = new THREE.Group();
  stinkGroup.name = 'stinkGroup';
  const bubbleGeo = new THREE.SphereGeometry(0.045, 8, 6);
  for (const [bx, by, bz] of [
    [-0.18, heightOffset, 0.12],
    [0.16, heightOffset + 0.08, -0.08],
    [0.0, heightOffset + 0.14, 0.16],
  ]) {
    const b = new THREE.Mesh(bubbleGeo, pal.rottenMat);
    b.position.set(bx, by, bz);
    stinkGroup.add(b);
  }
  g.add(stinkGroup);
}

export function createIngredientModel(type: IngredientType, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  let nestFactor = 0.96;

  switch (type) {
    case 'cheese': {
      const geo = createMeltedCheeseGeometry(0.64, 0.055);
      const mesh = new THREE.Mesh(geo, pal.cheeseMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.y = 0.28;
      g.add(mesh);
      nestFactor = 0.66;
      break;
    }

    case 'goldencheese': {
      const geo = createMeltedCheeseGeometry(0.66, 0.062);
      const mesh = new THREE.Mesh(geo, pal.goldenCheeseMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.y = 0.35;
      g.add(mesh);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), pal.goldenCheeseMat);
      gem.position.y = 0.072;
      g.add(gem);
      nestFactor = 0.65;
      break;
    }

    case 'lettuce': {
      const leaf1 = new THREE.Mesh(createLettuceLeafGeometry(0.7, 0.4), pal.lettuceMat);
      leaf1.position.y = 0.02;
      leaf1.castShadow = true;
      leaf1.receiveShadow = true;
      const leaf2 = new THREE.Mesh(createLettuceLeafGeometry(0.62, 2.3), pal.lettuceMat);
      leaf2.position.y = 0.048;
      leaf2.rotation.y = 0.85;
      leaf2.castShadow = true;
      const leaf3 = new THREE.Mesh(createLettuceLeafGeometry(0.54, 4.1), pal.lettuceMat);
      leaf3.position.y = 0.072;
      leaf3.rotation.y = 1.7;
      leaf3.castShadow = true;
      g.add(leaf1, leaf2, leaf3);
      nestFactor = 0.84;
      break;
    }

    case 'tomato': {
      // Multi-material cylinder: outer glossy red skin on curved edge + juicy seeded pulp top/bottom
      const sliceGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.078, 24);
      const mats = [pal.tomatoOuterMat, pal.tomatoSliceMat, pal.tomatoSliceMat];
      for (const [ox, oz, ry, tilt] of [
        [-0.24, -0.14, 0.2, 0.04],
        [0.24, -0.1, 1.4, -0.04],
        [0.02, 0.24, 2.5, 0.03],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, mats);
        slice.position.set(ox, 0.039, oz);
        slice.rotation.set(tilt, ry, -tilt);
        slice.castShadow = true;
        slice.receiveShadow = true;
        g.add(slice);
      }
      nestFactor = 0.96;
      break;
    }

    case 'onion': {
      const outerRingGeo = new THREE.TorusGeometry(0.28, 0.042, 10, 24);
      outerRingGeo.rotateX(Math.PI / 2);
      const innerRingGeo = new THREE.TorusGeometry(0.165, 0.032, 8, 20);
      innerRingGeo.rotateX(Math.PI / 2);
      for (const [ox, oz, sc] of [
        [-0.18, -0.12, 1.0],
        [0.2, -0.08, 0.92],
        [0.0, 0.2, 0.95],
      ]) {
        const ring = new THREE.Mesh(outerRingGeo, pal.onionMat);
        ring.scale.setScalar(sc);
        ring.position.set(ox, 0.042, oz);
        ring.castShadow = true;
        const inner = new THREE.Mesh(innerRingGeo, pal.eggWhiteMat);
        inner.scale.setScalar(sc);
        inner.position.set(ox, 0.04, oz);
        g.add(ring, inner);
      }
      nestFactor = 0.95;
      break;
    }

    case 'cucumber': {
      const sliceGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.068, 20);
      const mats = [pal.cucumberOuterMat, pal.cucumberSliceMat, pal.cucumberSliceMat];
      for (const [ox, oz, ry] of [
        [-0.24, -0.16, 0.1],
        [0.24, -0.14, 0.8],
        [-0.16, 0.22, 1.7],
        [0.22, 0.2, 2.2],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, mats);
        slice.position.set(ox, 0.034, oz);
        slice.rotation.y = ry;
        slice.castShadow = true;
        g.add(slice);
      }
      nestFactor = 0.98;
      break;
    }

    case 'egg': {
      const white = new THREE.Mesh(createEggWhiteGeometry(), pal.eggWhiteMat);
      white.castShadow = true;
      white.receiveShadow = true;
      const yolkGeo = new THREE.SphereGeometry(0.22, 20, 14);
      yolkGeo.scale(1.0, 0.58, 1.0);
      const yolk = new THREE.Mesh(yolkGeo, pal.eggYolkMat);
      yolk.position.set(0.03, 0.036, -0.02);
      yolk.castShadow = true;
      g.add(white, yolk);
      nestFactor = 0.88;
      break;
    }

    case 'chicken': {
      const geo = createChickenCutletGeometry();
      const fillet = new THREE.Mesh(geo, pal.chickenMat);
      fillet.castShadow = true;
      fillet.receiveShadow = true;
      fillet.rotation.y = 0.24;
      g.add(fillet);
      nestFactor = 0.96;
      break;
    }

    case 'bacon': {
      const s1 = createBaconStripGeometry(1.24, 0.26, 0.2);
      const m1 = new THREE.Mesh(s1, pal.baconMat);
      m1.position.set(-0.02, 0.03, -0.22);
      m1.rotation.y = 0.28;
      m1.castShadow = true;
      const s2 = createBaconStripGeometry(1.24, 0.26, 1.8);
      const m2 = new THREE.Mesh(s2, pal.baconMat);
      m2.position.set(0.02, 0.048, 0.02);
      m2.rotation.y = -0.22;
      m2.castShadow = true;
      const s3 = createBaconStripGeometry(1.18, 0.25, 3.4);
      const m3 = new THREE.Mesh(s3, pal.baconMat);
      m3.position.set(0.01, 0.064, 0.24);
      m3.rotation.y = 0.14;
      m3.castShadow = true;
      g.add(m1, m2, m3);
      nestFactor = 0.86;
      break;
    }

    case 'patty': {
      const pattyGeo = createJuicyPattyGeometry(0.66, 0.185);
      const patty = new THREE.Mesh(pattyGeo, pal.pattyMat);
      patty.position.y = 0.092;
      patty.castShadow = true;
      patty.receiveShadow = true;
      g.add(patty);
      nestFactor = 0.98;
      break;
    }

    case 'sausage': {
      const sGeo = createCurvedSausageGeometry();
      const capGeo = new THREE.SphereGeometry(0.115, 10, 8);
      for (const oz of [-0.21, 0.21]) {
        const linkGroup = new THREE.Group();
        const link = new THREE.Mesh(sGeo, pal.sausageMat);
        link.castShadow = true;
        linkGroup.add(link);

        for (const cx of [-0.42, 0.42]) {
          const cap = new THREE.Mesh(capGeo, pal.sausageMat);
          cap.position.set(cx, 0, -0.05);
          linkGroup.add(cap);
        }
        linkGroup.position.set(0, 0.118, oz);
        linkGroup.rotation.y = oz < 0 ? 0.18 : -0.16;
        g.add(linkGroup);
      }
      nestFactor = 0.95;
      break;
    }

    case 'pickle': {
      const sliceGeo = createCrinkledPickleGeometry(0.22, 0.062);
      const mats = [pal.pickleOuterMat, pal.pickleSliceMat, pal.pickleSliceMat];
      for (const [ox, oz, ry] of [
        [-0.24, -0.18, 0.3],
        [0.24, -0.16, 1.1],
        [-0.18, 0.22, 2.0],
        [0.22, 0.2, 0.7],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, mats);
        slice.position.set(ox, 0.031, oz);
        slice.rotation.y = ry;
        slice.castShadow = true;
        g.add(slice);
      }
      nestFactor = 0.98;
      break;
    }

    case 'chilli': {
      const podGeo = createCurvedChilliGeometry();
      const stemGeo = new THREE.CylinderGeometry(0.024, 0.034, 0.12, 6);
      stemGeo.rotateZ(Math.PI / 4);
      for (const [oz, ry] of [
        [-0.15, 0.24],
        [0.15, -0.34],
      ]) {
        const pod = new THREE.Mesh(podGeo, pal.chilliMat);
        pod.position.set(0, 0.03, oz);
        pod.rotation.y = ry;
        pod.castShadow = true;
        const stem = new THREE.Mesh(stemGeo, pal.cucumberOuterMat);
        stem.position.set(-0.36, 0.11, oz);
        g.add(pod, stem);
      }
      nestFactor = 0.9;
      break;
    }

    case 'hotsauce': {
      const puddleGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.048, 20);
      const puddle = new THREE.Mesh(puddleGeo, pal.hotSauceMat);
      puddle.position.y = 0.024;
      puddle.castShadow = true;
      const swirlGeo = new THREE.TorusGeometry(0.24, 0.044, 8, 24);
      swirlGeo.rotateX(Math.PI / 2);
      const swirl = new THREE.Mesh(swirlGeo, pal.chilliMat);
      swirl.position.y = 0.052;
      const dropGeo = new THREE.SphereGeometry(0.06, 8, 6);
      for (const [dx, dz] of [
        [-0.45, 0.22],
        [0.44, -0.2],
      ]) {
        const drop = new THREE.Mesh(dropGeo, pal.chilliMat);
        drop.scale.y = 0.55;
        drop.position.set(dx, 0.025, dz);
        g.add(drop);
      }
      g.add(puddle, swirl);
      nestFactor = 0.88;
      break;
    }

    case 'truffle': {
      const truffleGeo = new THREE.DodecahedronGeometry(0.24, 1);
      truffleGeo.scale(1.22, 0.52, 1.0);
      for (const [ox, oz] of [
        [-0.18, -0.06],
        [0.18, 0.08],
      ]) {
        const lump = new THREE.Mesh(truffleGeo, pal.truffleMat);
        lump.position.set(ox, 0.09, oz);
        lump.castShadow = true;
        g.add(lump);
      }
      // Shimmering 24k gold-leaf accent flake
      const flake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.14), pal.goldenCheeseMat);
      flake.position.set(0.02, 0.21, 0.02);
      flake.rotation.y = 0.6;
      g.add(flake);
      nestFactor = 0.94;
      break;
    }

    case 'rotten_tomato': {
      const sliceGeo = new THREE.CylinderGeometry(0.32, 0.3, 0.065, 14);
      for (const [ox, oz] of [
        [-0.2, -0.1],
        [0.2, 0.14],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, pal.rottenMat);
        slice.position.set(ox, 0.032, oz);
        slice.castShadow = true;
        const mold = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), pal.moldPurpleMat);
        mold.scale.y = 0.42;
        mold.position.set(ox + 0.05, 0.068, oz);
        g.add(slice, mold);
      }
      addBadStinkOrbs(g, pal, 0.18);
      nestFactor = 0.94;
      break;
    }

    case 'spoiled_meat': {
      const meatGeo = createJuicyPattyGeometry(0.58, 0.14, 3.1);
      const meat = new THREE.Mesh(meatGeo, pal.rottenMat);
      meat.position.y = 0.07;
      meat.castShadow = true;
      g.add(meat);
      for (const [ox, oz] of [
        [-0.22, 0.1],
        [0.2, -0.14],
      ]) {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), pal.moldPurpleMat);
        spot.scale.y = 0.38;
        spot.position.set(ox, 0.14, oz);
        g.add(spot);
      }
      addBadStinkOrbs(g, pal, 0.24);
      nestFactor = 0.95;
      break;
    }

    case 'garbage': {
      const canGeo = new THREE.CylinderGeometry(0.14, 0.13, 0.36, 12);
      canGeo.rotateZ(Math.PI / 2);
      const can = new THREE.Mesh(canGeo, pal.chromeMat);
      can.position.set(-0.1, 0.12, 0);
      can.rotation.y = 0.5;
      can.castShadow = true;
      const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), pal.garbageMat);
      bag.scale.set(1.2, 0.62, 1.0);
      bag.position.set(0.2, 0.1, 0.06);
      g.add(can, bag);
      addBadStinkOrbs(g, pal, 0.25);
      nestFactor = 0.92;
      break;
    }

    case 'dirty_food': {
      const lumpGeo = new THREE.DodecahedronGeometry(0.26, 0);
      lumpGeo.scale(1.5, 0.4, 1.3);
      const lump = new THREE.Mesh(lumpGeo, pal.dirtyMat);
      lump.position.y = 0.08;
      lump.castShadow = true;
      const slime = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), pal.rottenMat);
      slime.scale.set(1.4, 0.34, 1.2);
      slime.position.set(0.1, 0.12, -0.05);
      g.add(lump, slime);
      addBadStinkOrbs(g, pal, 0.22);
      nestFactor = 0.93;
      break;
    }

    case 'boot': {
      const sole = new THREE.Mesh(createExtrudedRoundedSlab(0.22, 0.08, 0.06, 0.015), pal.dirtyMat);
      sole.scale.set(1.4, 1, 0.72);
      sole.position.set(0, 0.03, 0);
      sole.castShadow = true;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.25), pal.bootMat);
      upper.position.set(-0.06, 0.12, 0);
      upper.castShadow = true;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.15, 10), pal.bootMat);
      cuff.position.set(-0.15, 0.21, 0);
      g.add(sole, upper, cuff);
      addBadStinkOrbs(g, pal, 0.3);
      nestFactor = 0.9;
      break;
    }
  }

  normalizeGroupBaseAndHeight(g, nestFactor);
  return g;
}

export function createCollectibleProp(
  type: IngredientType,
  pal: MaterialPalette,
  isBad: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const meta = INGREDIENT_CATALOG[type];

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), pal.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  g.add(shadow);

  const ringGeo = new THREE.RingGeometry(0.48, 0.68, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const glowMat = isBad
    ? pal.badPedestalGlowMat
    : meta.category === 'special'
      ? pal.specialPedestalGlowMat
      : pal.pedestalGlowMat;
  const ring = new THREE.Mesh(ringGeo, glowMat);
  ring.name = 'haloRing';
  ring.position.y = 0.032;
  g.add(ring);

  // Sleek upward pickup spotlight cone for appetizing presentation
  if (!isBad) {
    const beamMat = new THREE.MeshBasicMaterial({
      color: meta.category === 'special' ? 0xfde047 : 0xffffff,
      transparent: true,
      opacity: meta.category === 'special' ? 0.24 : 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.64, 0.95, 18, 1, true), beamMat);
    beam.position.y = 0.48;
    g.add(beam);
  }

  const model = createIngredientModel(type, pal);
  model.position.y = 0.3;
  model.scale.setScalar(meta.category === 'special' ? 1.2 : 1.06);
  model.name = 'spinModel';
  g.add(model);

  return g;
}

export function createObstacleModel(type: ObstacleType, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.65), pal.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  g.add(shadow);

  if (type === 'blade') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.24, 16), pal.hazardMat);
    base.position.y = 0.12;
    base.castShadow = true;
    g.add(base);

    const bladeGroup = new THREE.Group();
    bladeGroup.name = 'animatedPart';
    bladeGroup.position.y = 0.58;

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.06, 28), pal.chromeMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;
    bladeGroup.add(disc);

    const toothMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.4 });
    const toothGeo = new THREE.ConeGeometry(0.115, 0.3, 4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, toothMat);
      tooth.position.set(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0);
      tooth.rotation.z = a - Math.PI / 2;
      bladeGroup.add(tooth);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), pal.hazardMat);
    hub.rotation.x = Math.PI / 2;
    bladeGroup.add(hub);
    g.add(bladeGroup);
  } else if (type === 'knife') {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.35, 12), pal.chromeMat);
    pillar.position.set(-0.85, 1.18, 0);
    pillar.castShadow = true;
    g.add(pillar);

    const swingPivot = new THREE.Group();
    swingPivot.name = 'animatedPart';
    swingPivot.position.set(-0.85, 2.15, 0);

    const handleMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.58, 12), handleMat);
    handle.position.y = -0.3;
    swingPivot.add(handle);

    // Brass rivets on cleaver handle
    const rivetMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    for (const ry of [-0.18, -0.4]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), rivetMat);
      rivet.position.set(0, ry, 0.095);
      swingPivot.add(rivet);
    }

    const bladeGeo = new THREE.BoxGeometry(0.46, 1.32, 0.055);
    const blade = new THREE.Mesh(bladeGeo, pal.chromeMat);
    blade.position.y = -1.16;
    blade.castShadow = true;
    swingPivot.add(blade);

    const edgeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.45 });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.32, 0.06), edgeMat);
    edge.position.set(0.23, -1.16, 0);
    swingPivot.add(edge);

    g.add(swingPivot);
  } else if (type === 'barrier') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
    for (const px of [-0.72, 0.72]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.98, 12), postMat);
      post.position.set(px, 0.49, 0);
      post.castShadow = true;
      g.add(post);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 0.22), pal.barrierMat);
    board.position.y = 0.68;
    board.castShadow = true;
    board.receiveShadow = true;
    g.add(board);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.11, 0.25), pal.hazardMat);
    cap.position.y = 0.97;
    g.add(cap);
  } else if (type === 'rotten') {
    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.09, 20), pal.rottenMat);
    puddle.position.y = 0.045;
    puddle.receiveShadow = true;
    g.add(puddle);

    for (const [ox, oz, r] of [
      [-0.32, -0.15, 0.2],
      [0.28, 0.14, 0.22],
      [0.02, -0.26, 0.16],
      [-0.14, 0.26, 0.15],
    ]) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), pal.moldPurpleMat);
      blob.scale.y = 0.55;
      blob.position.set(ox, 0.11, oz);
      blob.castShadow = true;
      g.add(blob);
    }
  } else if (type === 'spinner') {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.95, 14), pal.hazardMat);
    hub.position.y = 0.48;
    hub.castShadow = true;
    g.add(hub);

    const arms = new THREE.Group();
    arms.name = 'animatedPart';
    arms.position.y = 0.62;
    const armMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.18), armMat);
    bar1.castShadow = true;
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.1), armMat);
    bar2.castShadow = true;
    arms.add(bar1, bar2);

    const endMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.2 });
    for (const [ex, ez] of [
      [-1.05, 0],
      [1.05, 0],
      [0, -1.05],
      [0, 1.05],
    ]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), endMat);
      cap.position.set(ex, 0, ez);
      arms.add(cap);
    }
    g.add(arms);
  } else if (type === 'wall') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 0.45), pal.brickWallMat);
    wall.position.y = 0.68;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 0.52), pal.hazardMat);
    trim.position.y = 1.39;
    g.add(trim);
  } else if (type === 'crusher') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.4 });
    for (const px of [-0.9, 0.9]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.22), frameMat);
      post.position.set(px, 1.3, 0);
      post.castShadow = true;
      g.add(post);
    }
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.26, 0.34), pal.hazardMat);
    topBeam.position.y = 2.62;
    g.add(topBeam);

    // Warning beacons on top beam
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xef4444,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    for (const bx of [-0.75, 0.75]) {
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 10), beaconMat);
      beacon.position.set(bx, 2.82, 0);
      g.add(beacon);
    }

    const piston = new THREE.Group();
    piston.name = 'animatedPart';
    piston.position.y = 1.65;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 0.65), pal.barrierMat);
    head.castShadow = true;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 12), pal.chromeMat);
    rod.position.y = 0.78;
    piston.add(head, rod);
    g.add(piston);
  } else if (type === 'fire') {
    // Sizzling kitchen grill bar with glowing embers & animated 3D flame cones
    const troughMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
    const trough = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.26, 0.62), troughMat);
    trough.position.y = 0.13;
    trough.castShadow = true;
    trough.receiveShadow = true;
    g.add(trough);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.68), pal.hazardMat);
    trim.position.y = 0.25;
    g.add(trim);

    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    const emberBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.08, 0.36), emberMat);
    emberBar.position.y = 0.29;
    g.add(emberBar);

    const flamesGroup = new THREE.Group();
    flamesGroup.name = 'animatedPart';
    const outerGeo = new THREE.ConeGeometry(0.2, 0.78, 10);
    const coreGeo = new THREE.ConeGeometry(0.11, 0.46, 8);
    for (let i = 0; i < 5; i++) {
      const fx = -0.68 + i * 0.34;
      const fWrap = new THREE.Group();
      fWrap.position.set(fx, 0.3, (i % 2 === 0 ? -1 : 1) * 0.04);
      const outer = new THREE.Mesh(outerGeo, pal.flameOuterMat);
      outer.position.y = 0.38;
      const core = new THREE.Mesh(coreGeo, pal.flameCoreMat);
      core.position.y = 0.26;
      fWrap.add(outer, core);
      flamesGroup.add(fWrap);
    }
    g.add(flamesGroup);
  }

  return g;
}

export function createChoiceGate(
  leftOpt: GateOption,
  rightOpt: GateOption,
  anisotropy: number,
): THREE.Group {
  const g = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.26, metalness: 0.16 });
  const postGeo = new THREE.CylinderGeometry(0.14, 0.17, 3.1, 14);
  for (const px of [-3.35, 0, 3.35]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, 1.55, 0);
    post.castShadow = true;
    g.add(post);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.32, 0.32), postMat);
  beam.position.y = 3.12;
  beam.castShadow = true;
  g.add(beam);

  const buildPanel = (opt: GateOption, cx: number) => {
    const tex = createGateSignTexture(opt.label, opt.subLabel, opt.accentColor, anisotropy);
    const panelMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 1.52), panelMat);
    panel.position.set(cx, 1.82, 0.08);
    g.add(panel);

    const glassMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(opt.accentColor),
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.8), glassMat);
    glass.position.set(cx, 1.4, 0);
    g.add(glass);
  };

  buildPanel(leftOpt, -1.68);
  buildPanel(rightOpt, 1.68);

  return g;
}

export function createBoostPad(pal: MaterialPalette): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ map: pal.boostPadTex, transparent: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 3.2), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.032;
  return mesh;
}

export function createCloudCluster(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
  });
  const blobs: [number, number, number, number][] = [
    [0, 0, 0, 2.2],
    [-1.7, -0.3, 0.3, 1.55],
    [1.8, -0.25, -0.2, 1.65],
    [0.5, 0.75, 0.2, 1.45],
  ];
  for (const [bx, by, bz, r] of blobs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat);
    m.scale.set(1.22, 0.78, 0.95);
    m.position.set(bx, by, bz);
    g.add(m);
  }
  return g;
}

export function createSideBarrierSegment(length: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 });
  const railMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.24, metalness: 0.16 });
  const capMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.25,
    roughness: 0.22,
  });

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, length), railMat);
  topRail.position.y = 0.56;
  topRail.castShadow = true;
  const lowRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, length), postMat);
  lowRail.position.y = 0.28;
  g.add(topRail, lowRail);

  const postCount = Math.max(2, Math.floor(length / 7));
  for (let i = 0; i < postCount; i++) {
    const z = -length * 0.5 + (i + 0.5) * (length / postCount);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.7, 10), postMat);
    post.position.set(0, 0.35, z);
    post.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), capMat);
    cap.position.set(0, 0.73, z);
    g.add(post, cap);
  }
  return g;
}

export function createTrackPillar(): THREE.Group {
  const g = new THREE.Group();
  const colMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.52 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.4 });
  for (const px of [-2.85, 2.85]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.65, 12), colMat);
    col.position.set(px, -1.05, 0);
    col.castShadow = true;
    g.add(col);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.38, 0.48), accentMat);
  cross.position.set(0, -0.78, 0);
  g.add(cross);
  return g;
}

export function createSidewalkLamp(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.55 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.32, 10), poleMat);
  base.position.y = 0.16;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.3, 10), poleMat);
  pole.position.y = 1.75;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.1), poleMat);
  arm.position.set(-0.32, 3.35, 0);
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.25, 12),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.3 }),
  );
  shade.position.set(-0.62, 3.24, 0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bulbMat);
  bulb.position.set(-0.62, 3.1, 0);
  g.add(base, pole, arm, shade, bulb);
  return g;
}

export function createFestiveArch(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 });
  for (const px of [-4.2, 4.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.85, 10), poleMat);
    pole.position.set(px, 1.92, 0);
    pole.castShadow = true;
    g.add(pole);
  }
  const colors = [0xef4444, 0xfbbf24, 0x38bdf8, 0x22c55e, 0xa855f7, 0xf97316];
  const flagGeo = new THREE.ConeGeometry(0.28, 0.54, 4);
  flagGeo.rotateX(Math.PI);
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const x = THREE.MathUtils.lerp(-3.7, 3.7, t);
    const sag = Math.sin(t * Math.PI) * 0.46;
    const flag = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.42 }),
    );
    flag.position.set(x, 3.68 - sag, 0);
    g.add(flag);
  }
  return g;
}

export function createFoodDecorProp(seed: number): THREE.Group {
  const g = new THREE.Group();
  const variant = seed % 4;
  if (variant === 0) {
    // Giant 3D Burger Roof Prop
    const bunMat = new THREE.MeshStandardMaterial({ color: 0xe2882b, roughness: 0.48 });
    const pattyMat = new THREE.MeshStandardMaterial({ color: 0x5c2810, roughness: 0.68 });
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 });
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.88, 0.35, 18), bunMat);
    bot.position.y = 0.18;
    const pat = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.28, 18), pattyMat);
    pat.position.y = 0.48;
    const chz = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), cheeseMat);
    chz.position.y = 0.65;
    chz.rotation.y = 0.4;
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), bunMat);
    top.position.y = 0.7;
    g.add(bot, pat, chz, top);
  } else if (variant === 1) {
    // Giant 3D Frosted Donut
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.42, 12, 24),
      new THREE.MeshStandardMaterial({ color: 0xe6a15c, roughness: 0.58 }),
    );
    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.35, 10, 24),
      new THREE.MeshPhysicalMaterial({ color: seed % 2 === 0 ? 0xf472b6 : 0x38bdf8, roughness: 0.16, clearcoat: 0.88 }),
    );
    icing.position.z = 0.12;
    g.add(dough, icing);
  } else if (variant === 2) {
    // Giant Diner Soda Cup
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.65, 2.0, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.34 }),
    );
    cup.position.y = 1.0;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
    );
    lid.position.y = 2.02;
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 }),
    );
    straw.position.set(0.18, 2.42, 0);
    straw.rotation.z = -0.22;
    g.add(cup, lid, straw);
  } else {
    // Giant Swirl Ice Cream Cone
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.5, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 }),
    );
    cone.rotation.x = Math.PI;
    cone.position.y = 0.75;
    const scoop = new THREE.Mesh(
      new THREE.SphereGeometry(0.76, 16, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.2, clearcoat: 0.75 }),
    );
    scoop.position.y = 1.65;
    const cherry = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 8),
      new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.12, clearcoat: 0.95 }),
    );
    cherry.position.y = 2.45;
    g.add(cone, scoop, cherry);
  }
  return g;
}

export function createRestaurantBuilding(
  wallColor: number,
  awningColor: string,
  anisotropy: number,
  width = 5.4,
  height = 5.6,
  depth = 5.4,
  roofSignSeed = 0,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.68 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Decorative base kickplate + stepped cornice parapet
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfffdf7, roughness: 0.42 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.55, depth + 0.16), trimMat);
  plinth.position.y = 0.28;
  g.add(plinth);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 0.45, 0.42, depth + 0.45), trimMat);
  roof.position.y = height + 0.18;
  g.add(roof);

  // Rooftop rotating giant 3D food mascot sign
  const roofSign = createFoodDecorProp(roofSignSeed);
  roofSign.name = 'roofSign';
  roofSign.scale.setScalar(0.88);
  roofSign.position.set(0, height + 0.42, 0);
  g.add(roofSign);

  const awningMat = new THREE.MeshStandardMaterial({
    map: createAwningTexture(anisotropy, awningColor),
    roughness: 0.5,
  });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.24, 1.45), awningMat);
  awning.position.set(0, 2.5, depth * 0.5 + 0.62);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  g.add(awning);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.48,
    roughness: 0.14,
  });
  const winGeo = new THREE.BoxGeometry(width * 0.28, 1.08, 0.12);
  for (const wx of [-width * 0.24, width * 0.24]) {
    const w = new THREE.Mesh(winGeo, winMat);
    w.position.set(wx, height * 0.68, depth * 0.5 + 0.04);
    g.add(w);
  }

  // Front Diner Door + Sidewalk Patio Umbrella
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 1.85, 0.1),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.18, clearcoat: 0.8 }),
  );
  door.position.set(0, 0.92, depth * 0.5 + 0.03);
  g.add(door);

  const umbPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.65, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  umbPole.position.set(width * 0.34, 0.82, depth * 0.5 + 1.15);
  const umbTop = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.45, 12), awningMat);
  umbTop.position.set(width * 0.34, 1.72, depth * 0.5 + 1.15);
  umbTop.castShadow = true;
  g.add(umbPole, umbTop);

  return g;
}

export function createStylizedTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.32, 1.75, 10),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }),
  );
  trunk.position.y = 0.88;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.68 });
  const highlightMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.62 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), leafMat);
  c1.position.y = 2.25;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 10), highlightMat);
  c2.position.set(0.38, 2.95, 0.22);
  c2.castShadow = true;
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), leafMat);
  c3.position.set(-0.42, 2.7, -0.18);
  c3.castShadow = true;
  g.add(c1, c2, c3);

  g.scale.setScalar(scale);
  return g;
}

export function createHorizonHills(courseLength: number): THREE.Group {
  const g = new THREE.Group();
  const hillMats = [
    new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.92 }),
  ];
  for (let i = 0; i < 10; i++) {
    const z = -i * (courseLength / 8) + 15;
    for (const side of [-1, 1]) {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(14 + (i % 3) * 4, 14, 10),
        hillMats[i % 2],
      );
      hill.scale.set(1.6, 0.42, 1.8);
      hill.position.set(side * (36 + (i % 2) * 8), -4.5, z);
      g.add(hill);
    }
  }
  return g;
}

function createSculptedCartoonHeadGeo(radius: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 36, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / radius;
    const ny = y / radius;
    const nz = z / radius;

    // Slightly wider chubby lower cheeks, tapered forehead
    const cheekWiden = ny < 0.05 && ny > -0.58 ? 1.1 : ny > 0.25 ? 0.93 : 1.02;
    x *= cheekWiden;

    // Gentle brow ridge protrusion
    if (ny > 0.22 && ny < 0.56 && nz > 0.45) {
      z += 0.065 * radius * Math.cos(((ny - 0.38) / 0.18) * Math.PI * 0.5);
    }

    // Flattened/recessed front mouth zone so wide-open mouth & lips sit naturally
    if (ny < -0.08 && ny > -0.68 && nz > 0.5 && Math.abs(nx) < 0.58) {
      const mouthMask =
        Math.cos((nx / 0.58) * Math.PI * 0.5) *
        Math.cos(((ny + 0.36) / 0.3) * Math.PI * 0.5);
      z -= Math.max(0, mouthMask) * 0.14 * radius;
    }

    // Slightly rounded chin taper at very bottom
    if (ny < -0.55) {
      y *= 1.05;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCartoonLipArcGeometry(
  width: number,
  arcDrop: number,
  thickness: number,
  zCurve: number,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-width, 0, -zCurve * 0.65),
    new THREE.Vector3(-width * 0.48, arcDrop * 0.72, zCurve * 0.35),
    new THREE.Vector3(0, arcDrop, zCurve * 0.55),
    new THREE.Vector3(width * 0.48, arcDrop * 0.72, zCurve * 0.35),
    new THREE.Vector3(width, 0, -zCurve * 0.65),
  ]);
  return new THREE.TubeGeometry(curve, 20, thickness, 10, false);
}

function createSculptedTongue(pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group();
  const baseGeo = new THREE.SphereGeometry(0.46, 18, 12);
  baseGeo.scale(1.12, 0.38, 1.48);
  const base = new THREE.Mesh(baseGeo, pal.humanTongueMat);
  g.add(base);

  const tipGeo = new THREE.SphereGeometry(0.32, 14, 10);
  tipGeo.scale(1.1, 0.34, 1.15);
  const tip = new THREE.Mesh(tipGeo, pal.humanTongueMat);
  tip.position.set(0, -0.02, 0.52);
  g.add(tip);

  // Subtle tongue center groove ridge
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.4 });
  const groove = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.62, 4, 8), grooveMat);
  groove.rotation.x = Math.PI / 2;
  groove.position.set(0, 0.13, 0.22);
  g.add(groove);
  return g;
}

function createTeethRow(pal: MaterialPalette, count: number, radiusX: number, radiusZ: number, toothH: number): THREE.Group {
  const g = new THREE.Group();
  const toothGeo = new THREE.BoxGeometry(0.115, toothH, 0.1);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const angle = t * 0.78;
    const tx = Math.sin(angle) * radiusX;
    const tz = Math.cos(angle) * radiusZ;
    const tooth = new THREE.Mesh(toothGeo, pal.humanTeethMat);
    tooth.position.set(tx, 0, tz);
    tooth.rotation.y = angle;
    g.add(tooth);
  }
  return g;
}

export function createFinishStation(
  pal: MaterialPalette,
  anisotropy: number,
  customer?: CustomerProfile,
): {
  group: THREE.Group;
  customerGroup: THREE.Group;
  customerHeadMat: THREE.MeshPhysicalMaterial;
} {
  const group = new THREE.Group();
  const shirtColor = customer?.shirtColor ?? 0x0ea5e9;
  const capColor = customer?.capColor ?? 0xef4444;
  const skinColor = customer?.skinColor ?? 0xfdba74;
  const visorColor = new THREE.Color(capColor).multiplyScalar(0.84).getHex();
  const serveLabel = customer ? `FEED ${customer.name.toUpperCase()}!` : 'GIANT FEAST!';

  const checker = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 2.0), pal.finishMat);
  checker.position.y = 0.04;
  checker.receiveShadow = true;
  group.add(checker);

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 0.9, 13.6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.48 }),
  );
  plaza.position.set(0, -0.45, -7.2);
  plaza.receiveShadow = true;
  group.add(plaza);

  const plazaRim = new THREE.Mesh(
    new THREE.BoxGeometry(12.5, 0.28, 13.9),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.34 }),
  );
  plazaRim.position.set(0, -0.1, -7.2);
  group.add(plazaRim);

  // Red carpet runner leading up to the serving counter
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.04, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.62 }),
  );
  carpet.position.set(0, 0.025, -1.8);
  carpet.receiveShadow = true;
  group.add(carpet);

  // Festive Balloons at Stage Corners
  const balloonColors = [0xef4444, 0x38bdf8, 0xfacc15, 0xa855f7];
  const strMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const [bx, bz, cIdx] of [
    [-5.1, -2.5, 0],
    [-5.1, -10.5, 1],
    [5.1, -2.5, 2],
    [5.1, -10.5, 3],
  ] as const) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 6), strMat);
    str.position.set(bx, 1.7, bz);
    const bal = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 12),
      new THREE.MeshPhysicalMaterial({
        color: balloonColors[cIdx],
        roughness: 0.14,
        clearcoat: 0.92,
      }),
    );
    bal.name = 'balloon';
    bal.scale.y = 1.24;
    bal.position.set(bx, 3.6, bz);
    bal.castShadow = true;
    group.add(str, bal);
  }

  // Diner Serving Counter & Wooden Board
  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.24, 1.75),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 }),
  );
  tableTop.position.set(0, 1.02, -3.5);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  const tableBase = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 0.92, 1.42),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }),
  );
  tableBase.position.set(0, 0.46, -3.5);
  group.add(tableBase);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 0.88, 0.1, 28),
    pal.woodPlatterMat,
  );
  plate.position.set(0, 1.18, -3.5);
  plate.receiveShadow = true;
  group.add(plate);

  // =========================================================================
  // GIANT HUNGRY CARTOON MAN (Hero Visual Highlight!)
  // Towers behind the serving counter, visible from far down the track.
  // =========================================================================
  const customerGroup = new THREE.Group();
  customerGroup.position.set(0, 0, -6.5);

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.45 });
  const customerHeadMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.42,
    clearcoat: 0.14,
    clearcoatRoughness: 0.55,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xffedd5),
  });

  // Broad Upper Body & Rounded Shoulders
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.75, 2.45, 24), shirtMat);
  torso.position.y = 1.48;
  torso.castShadow = true;
  torso.receiveShadow = true;
  customerGroup.add(torso);

  for (const sx of [-1.52, 1.52]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), shirtMat);
    shoulder.position.set(sx, 2.48, 0);
    shoulder.castShadow = true;
    customerGroup.add(shoulder);
  }

  // Apron + Pocket + Shirt Collar + Bowtie
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.78, 0.28), apronMat);
  apron.position.set(0, 1.38, 1.36);
  apron.castShadow = true;
  customerGroup.add(apron);

  const pocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.46, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
  );
  pocket.position.set(0, 1.15, 1.52);
  customerGroup.add(pocket);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.14, 10, 22),
    apronMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 2.68, 0.08);
  customerGroup.add(collar);

  const bowTieMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.28 });
  const bowLeft = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.44, 4), bowTieMat);
  bowLeft.rotation.z = -Math.PI / 2;
  bowLeft.position.set(-0.24, 2.52, 1.48);
  const bowRight = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.44, 4), bowTieMat);
  bowRight.rotation.z = Math.PI / 2;
  bowRight.position.set(0.24, 2.52, 1.48);
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), bowTieMat);
  bowKnot.position.set(0, 2.52, 1.5);
  customerGroup.add(bowLeft, bowRight, bowKnot);

  // Thick Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.72, 18), customerHeadMat);
  neck.position.set(0, 2.94, 0.04);
  neck.castShadow = true;
  customerGroup.add(neck);

  // GIANT SCULPTED HEAD (radius 1.62 -> ~3.25 units wide!)
  const headGroup = new THREE.Group();
  headGroup.name = 'customerHead';
  headGroup.position.set(0, 4.48, 0.12);

  const cranium = new THREE.Mesh(createSculptedCartoonHeadGeo(1.62), customerHeadMat);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  // Ears with inner shells
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xf4a28c, roughness: 0.55 });
  for (const ex of [-1.66, 1.66]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), customerHeadMat);
    ear.scale.set(0.56, 1.08, 0.75);
    ear.position.set(ex, 0.04, -0.08);
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), earInnerMat);
    earInner.scale.set(0.42, 0.85, 0.55);
    earInner.position.set(ex * 0.98, 0.04, 0.02);
    headGroup.add(ear, earInner);
  }

  // Rosy Cheeks (puff during chewing)
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.48 });
  for (const [cx, name] of [
    [-0.95, 'leftCheek'],
    [0.95, 'rightCheek'],
  ] as const) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), cheekMat);
    cheek.name = name;
    cheek.scale.set(1.22, 0.82, 0.52);
    cheek.position.set(cx, -0.16, 1.28);
    headGroup.add(cheek);
  }

  // Hair Sideburns & Chef / Diner Cap
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.72 });
  for (const hx of [-1.36, 1.36]) {
    const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 6, 8), hairMat);
    sideburn.position.set(hx, 0.42, 0.46);
    headGroup.add(sideburn);
  }
  const frontHair = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), hairMat);
  frontHair.scale.set(1.85, 0.5, 0.65);
  frontHair.position.set(0, 1.12, 1.08);
  headGroup.add(frontHair);

  const capBand = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.48, 0.48, 24),
    new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.32 }),
  );
  capBand.position.y = 1.22;
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.46, 22, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 }),
  );
  capDome.scale.set(1.06, 0.66, 1.06);
  capDome.position.y = 1.56;
  capDome.castShadow = true;
  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(1.48, 1.48, 0.13, 22, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshStandardMaterial({ color: visorColor, roughness: 0.3 }),
  );
  visor.position.set(0, 1.06, 0.56);
  headGroup.add(capBand, capDome, visor);

  // Big Expressive Eyes with Separate Gaze Pivot + Upper & Lower Eyelids
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 0.9 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.65 });

  for (const [side, eyeName, gazeName, lidName, lowLidName, browName] of [
    [-0.56, 'leftEye', 'leftGaze', 'leftUpperLid', 'leftLowerLid', 'leftBrow'],
    [0.56, 'rightEye', 'rightGaze', 'rightUpperLid', 'rightLowerLid', 'rightBrow'],
  ] as const) {
    const eyePivot = new THREE.Group();
    eyePivot.name = eyeName;
    eyePivot.position.set(side, 0.34, 1.32);

    const gazePivot = new THREE.Group();
    gazePivot.name = gazeName;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), scleraMat);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), pal.humanIrisMat);
    iris.position.z = 0.195;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), pupilMat);
    pupil.position.z = 0.285;
    const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), glintMat);
    glintMain.position.set(0.068, 0.075, 0.355);
    const glintSub = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), glintMat);
    glintSub.position.set(-0.055, -0.045, 0.355);
    gazePivot.add(sclera, iris, pupil, glintMain, glintSub);

    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.382, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      customerHeadMat,
    );
    upperLid.name = lidName;
    upperLid.rotation.x = -Math.PI * 0.48;

    const lowerLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      customerHeadMat,
    );
    lowerLid.name = lowLidName;
    lowerLid.rotation.x = Math.PI * 0.48;

    eyePivot.add(gazePivot, upperLid, lowerLid);
    headGroup.add(eyePivot);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.48, 6, 10), browMat);
    brow.name = browName;
    brow.rotation.z = Math.PI / 2;
    brow.position.set(side, 0.82, 1.38);
    headGroup.add(brow);
  }

  // Large Cartoon Nose with Nostril Shadow Dimples
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(skinColor).lerp(new THREE.Color(0xf97316), 0.24).getHex(),
    roughness: 0.36,
    clearcoat: 0.22,
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), noseMat);
  nose.name = 'nose';
  nose.scale.set(1.18, 0.94, 1.24);
  nose.position.set(0, -0.01, 1.62);
  nose.castShadow = true;
  headGroup.add(nose);

  const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x7c2d12 });
  for (const nx of [-0.14, 0.14]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), nostrilMat);
    nostril.scale.set(1.1, 0.55, 0.8);
    nostril.position.set(nx, -0.14, 1.68);
    headGroup.add(nostril);
  }

  // Deep Inner Mouth Cavity + Uvula + Upper Lip + Curved Upper Teeth Row
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 20, 16),
    pal.humanInnerMouthMat,
  );
  mouthCavity.name = 'mouthCavity';
  mouthCavity.scale.set(1.12, 0.96, 0.88);
  mouthCavity.position.set(0, -0.5, 0.98);
  headGroup.add(mouthCavity);

  const uvula = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), pal.humanTongueMat);
  uvula.scale.set(0.85, 1.4, 0.85);
  uvula.position.set(0, -0.36, 0.62);
  headGroup.add(uvula);

  const upperLip = new THREE.Mesh(
    createCartoonLipArcGeometry(0.68, 0.1, 0.1, 0.26),
    pal.humanLipMat,
  );
  upperLip.name = 'upperLip';
  upperLip.position.set(0, -0.26, 1.38);
  headGroup.add(upperLip);

  const upperTeeth = createTeethRow(pal, 8, 0.56, 0.24, 0.14);
  upperTeeth.name = 'upperTeeth';
  upperTeeth.position.set(0, -0.34, 1.24);
  headGroup.add(upperTeeth);

  // Articulated Lower Jaw + Lower Lip + Lower Teeth + Detailed 3D Tongue
  const jawGroup = new THREE.Group();
  jawGroup.name = 'jawGroup';
  jawGroup.position.set(0, -0.34, 0.56);

  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.95, 22, 16), customerHeadMat);
  lowerJaw.scale.set(1.12, 0.58, 0.96);
  lowerJaw.position.set(0, -0.46, 0.54);
  lowerJaw.castShadow = true;
  jawGroup.add(lowerJaw);

  const lowerLip = new THREE.Mesh(
    createCartoonLipArcGeometry(0.64, -0.1, 0.1, 0.26),
    pal.humanLipMat,
  );
  lowerLip.name = 'lowerLip';
  lowerLip.position.set(0, -0.18, 0.82);
  jawGroup.add(lowerLip);

  const lowerTeeth = createTeethRow(pal, 8, 0.52, 0.22, 0.125);
  lowerTeeth.position.set(0, -0.14, 0.72);
  jawGroup.add(lowerTeeth);

  const tongue = createSculptedTongue(pal);
  tongue.name = 'tongue';
  tongue.position.set(0, -0.14, 0.64);
  jawGroup.add(tongue);

  // Invisible anchor at the exact mouth opening center for sandwich delivery
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'mouthAnchor';
  mouthAnchor.position.set(0, -0.52, 1.42);
  headGroup.add(mouthAnchor);

  headGroup.add(jawGroup);
  customerGroup.add(headGroup);

  // Articulated Arms & 3D Cartoon Hands
  const buildCartoonArm = (side: -1 | 1, name: string) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(side * 1.88, 2.38, 0.08);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 8, 12), shirtMat);
    upperArm.position.y = -0.45;
    upperArm.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.62, 8, 12), customerHeadMat);
    forearm.position.set(0, -1.05, 0.18);
    forearm.rotation.x = -0.35;
    forearm.castShadow = true;

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), customerHeadMat);
    palm.scale.set(1.0, 1.05, 0.82);
    palm.position.set(0, -1.45, 0.36);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.26, 6, 8), customerHeadMat);
    thumb.position.set(-side * 0.24, -1.24, 0.44);
    thumb.rotation.z = side * 0.45;

    for (let f = -1; f <= 1; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.22, 4, 6), customerHeadMat);
      finger.position.set(f * 0.12, -1.72, 0.38);
      pivot.add(finger);
    }

    pivot.add(upperArm, forearm, palm, thumb);
    return pivot;
  };

  customerGroup.add(buildCartoonArm(-1, 'leftArm'));
  customerGroup.add(buildCartoonArm(1, 'thumbsUpArm'));
  group.add(customerGroup);

  // Tall, Wide Finish Archway so the Giant Hungry Man's face is 100% unobstructed from afar!
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32 });
  for (const px of [-4.45, 4.45]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 7.6, 12), pillarMat);
    p.position.set(px, 3.8, 0);
    p.castShadow = true;
    group.add(p);
  }
  const bannerTex = createGateSignTexture('FINISH!', serveLabel, '#ef4444', anisotropy);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(9.4, 1.35, 0.38),
    new THREE.MeshBasicMaterial({ map: bannerTex }),
  );
  banner.position.set(0, 7.55, 0);
  group.add(banner);

  return { group, customerGroup, customerHeadMat };
}
