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
  const geo = new THREE.BoxGeometry(halfSize * 2, thickness, halfSize * 2, 16, 2, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(x) / halfSize;
    const nz = Math.abs(z) / halfSize;
    const cornerness = Math.pow(nx * nz, 1.3);
    const meltDrop = cornerness * 0.078;
    const edgeRound = Math.max(0, Math.max(nx, nz) - 0.84) * 0.032;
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
  const rBot = Math.min(halfW, halfD) * 0.22;
  const botW = halfW * 0.9;
  // Start along flat bottom left-to-right with smooth rounded bottom corners
  s.moveTo(-botW + rBot, -halfD);
  s.lineTo(botW - rBot, -halfD);
  s.quadraticCurveTo(botW, -halfD, botW + halfW * 0.03, -halfD + rBot);
  // Gently flared right side up to plump loaf shoulder
  s.bezierCurveTo(
    halfW * 0.98,
    -halfD * 0.12,
    halfW * 1.07,
    halfD * 0.45,
    halfW * 0.98,
    halfD * 0.72,
  );
  // Classic gently crowned loaf-top arch matching the reference sandwich slice
  s.bezierCurveTo(
    halfW * 0.84,
    halfD * 1.04,
    halfW * 0.28,
    halfD * 1.02,
    0,
    halfD * 0.97,
  );
  s.bezierCurveTo(
    -halfW * 0.28,
    halfD * 1.02,
    -halfW * 0.84,
    halfD * 1.04,
    -halfW * 0.98,
    halfD * 0.72,
  );
  // Left flared side down to rounded bottom-left corner
  s.bezierCurveTo(
    -halfW * 1.07,
    halfD * 0.45,
    -halfW * 0.98,
    -halfD * 0.12,
    -botW - halfW * 0.03,
    -halfD + rBot,
  );
  s.quadraticCurveTo(-botW, -halfD, -botW + rBot, -halfD);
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
  const geo = new THREE.CylinderGeometry(radius, radius * 0.98, 0.046, 64, 1, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    if (r > radius * 0.25) {
      const radialT = clamp01((r - radius * 0.25) / (radius * 0.75));
      const wave = Math.sin(angle * 9 + seed) * 0.048 + Math.cos(angle * 5 - seed) * 0.022;
      const lobePush =
        1 +
        Math.sin(angle * 9 + seed) * 0.115 * radialT +
        Math.cos(angle * 4 - seed) * 0.055 * radialT;
      pos.setXYZ(i, x * lobePush, y + wave * radialT, z * lobePush);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function createPlumpTomatoSliceGeo(radius: number, height: number): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const pts = [
    new THREE.Vector2(0, -halfH),
    new THREE.Vector2(radius * 0.72, -halfH),
    new THREE.Vector2(radius * 0.94, -halfH * 0.65),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.94, halfH * 0.65),
    new THREE.Vector2(radius * 0.72, halfH),
    new THREE.Vector2(0, halfH),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

function createBaconStripGeometry(length: number, width: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(length, 0.038, width, 22, 1, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const waveY = Math.sin(x * 7.6 + seed) * 0.036;
    const waveZ = Math.cos(x * 5.2 + seed) * 0.04;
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

function buildLoafBreadSlice(
  pal: MaterialPalette,
  halfW: number,
  halfD: number,
  bodyDepth: number,
  hasBottomCrumb: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const outerShape = createBreadBaseShape(halfW, halfD);
  const innerHoleShape = createBreadBaseShape(halfW * 0.87, halfD * 0.86);

  // 1. Thick golden-orange toasted crust base with soft pill-rounded bevels
  const crustGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: bodyDepth,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.036,
    bevelSegments: 5,
    curveSegments: 22,
  });
  crustGeo.rotateX(Math.PI / 2);
  crustGeo.translate(0, bodyDepth + 0.036, 0);
  const crust = new THREE.Mesh(crustGeo, pal.breadCrustMat);
  crust.castShadow = true;
  crust.receiveShadow = true;
  g.add(crust);

  // 2. Smooth rounded raised crust border framing the creamy inner crumb face (as in reference image)
  const rimShape = createBreadBaseShape(halfW * 1.01, halfD * 1.01);
  rimShape.holes.push(innerHoleShape);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 22,
  });
  rimGeo.rotateX(Math.PI / 2);
  rimGeo.translate(0, bodyDepth + 0.088, 0);
  const rim = new THREE.Mesh(rimGeo, pal.breadCrustMat);
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  // 3. Soft creamy-ivory recessed inner crumb face
  const crumbShape = createBreadBaseShape(halfW * 0.90, halfD * 0.89);
  const crumbGeo = new THREE.ExtrudeGeometry(crumbShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 20,
  });
  crumbGeo.rotateX(Math.PI / 2);
  crumbGeo.translate(0, bodyDepth + 0.076, 0);
  const crumb = new THREE.Mesh(crumbGeo, pal.breadCrumbMat);
  crumb.receiveShadow = true;
  g.add(crumb);

  if (hasBottomCrumb) {
    const bottomCrumb = new THREE.Mesh(crumbGeo.clone(), pal.breadCrumbMat);
    bottomCrumb.position.y = -(bodyDepth + 0.056);
    g.add(bottomCrumb);
  }

  return g;
}

export function createBottomBread(pal: MaterialPalette): THREE.Group {
  const g = buildLoafBreadSlice(pal, 0.76, 0.75, 0.115, false);
  normalizeGroupBaseAndHeight(g, 0.96);
  return g;
}

export function createTopBread(pal: MaterialPalette): THREE.Group {
  const g = buildLoafBreadSlice(pal, 0.76, 0.75, 0.11, true);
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
      const geo = createMeltedCheeseGeometry(0.69, 0.068);
      const mesh = new THREE.Mesh(geo, pal.cheeseMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.y = 0.32;
      g.add(mesh);
      nestFactor = 0.78;
      break;
    }

    case 'goldencheese': {
      const geo = createMeltedCheeseGeometry(0.71, 0.072);
      const mesh = new THREE.Mesh(geo, pal.goldenCheeseMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.y = 0.38;
      g.add(mesh);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), pal.goldenCheeseMat);
      gem.position.y = 0.082;
      g.add(gem);
      nestFactor = 0.76;
      break;
    }

    case 'lettuce': {
      // Lush, thick wavy lime-green leaf sheet peeking cleanly past the bread edges
      const leaf1 = new THREE.Mesh(createLettuceLeafGeometry(0.83, 0.5), pal.lettuceMat);
      leaf1.position.y = 0.038;
      leaf1.castShadow = true;
      leaf1.receiveShadow = true;
      const leaf2 = new THREE.Mesh(createLettuceLeafGeometry(0.73, 2.2), pal.lettuceMat);
      leaf2.position.y = 0.068;
      leaf2.rotation.y = 0.78;
      leaf2.castShadow = true;
      g.add(leaf1, leaf2);
      nestFactor = 0.88;
      break;
    }

    case 'tomato': {
      // Plump rounded glossy red tomato slices arranged so their rounded rims peek cleanly around edges
      const sliceGeo = createPlumpTomatoSliceGeo(0.36, 0.092);
      for (const [ox, oz, ry, tilt] of [
        [-0.3, -0.2, 0.2, 0.025],
        [0.3, -0.18, 1.4, -0.025],
        [-0.24, 0.28, 2.3, 0.02],
        [0.26, 0.26, 0.8, -0.02],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, pal.tomatoOuterMat);
        slice.position.set(ox, 0.048, oz);
        slice.rotation.set(tilt, ry, -tilt);
        slice.castShadow = true;
        slice.receiveShadow = true;
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.012, 22),
          pal.tomatoSliceMat,
        );
        cap.position.set(ox, 0.092, oz);
        cap.rotation.set(tilt, ry, -tilt);
        g.add(slice, cap);
      }
      nestFactor = 0.94;
      break;
    }

    case 'onion': {
      const outerRingGeo = new THREE.TorusGeometry(0.3, 0.048, 10, 24);
      outerRingGeo.rotateX(Math.PI / 2);
      const innerRingGeo = new THREE.TorusGeometry(0.18, 0.036, 8, 20);
      innerRingGeo.rotateX(Math.PI / 2);
      for (const [ox, oz, sc] of [
        [-0.19, -0.13, 1.0],
        [0.21, -0.09, 0.94],
        [0.0, 0.21, 0.96],
      ]) {
        const ring = new THREE.Mesh(outerRingGeo, pal.onionMat);
        ring.scale.setScalar(sc);
        ring.position.set(ox, 0.048, oz);
        ring.castShadow = true;
        const inner = new THREE.Mesh(innerRingGeo, pal.eggWhiteMat);
        inner.scale.setScalar(sc);
        inner.position.set(ox, 0.046, oz);
        g.add(ring, inner);
      }
      nestFactor = 0.95;
      break;
    }

    case 'cucumber': {
      const sliceGeo = new THREE.CylinderGeometry(0.265, 0.265, 0.08, 22);
      const mats = [pal.cucumberOuterMat, pal.cucumberSliceMat, pal.cucumberSliceMat];
      for (const [ox, oz, ry] of [
        [-0.25, -0.17, 0.1],
        [0.25, -0.15, 0.8],
        [-0.17, 0.23, 1.7],
        [0.23, 0.21, 2.2],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, mats);
        slice.position.set(ox, 0.04, oz);
        slice.rotation.y = ry;
        slice.castShadow = true;
        g.add(slice);
      }
      nestFactor = 0.98;
      break;
    }

    case 'egg': {
      const white = new THREE.Mesh(createEggWhiteGeometry(), pal.eggWhiteMat);
      white.scale.set(1.06, 1.05, 1.06);
      white.castShadow = true;
      white.receiveShadow = true;
      const yolkGeo = new THREE.SphereGeometry(0.24, 22, 16);
      yolkGeo.scale(1.0, 0.62, 1.0);
      const yolk = new THREE.Mesh(yolkGeo, pal.eggYolkMat);
      yolk.position.set(0.03, 0.042, -0.02);
      yolk.castShadow = true;
      g.add(white, yolk);
      nestFactor = 0.9;
      break;
    }

    case 'chicken': {
      const geo = createChickenCutletGeometry();
      const fillet = new THREE.Mesh(geo, pal.chickenMat);
      fillet.scale.set(1.06, 1.08, 1.06);
      fillet.castShadow = true;
      fillet.receiveShadow = true;
      fillet.rotation.y = 0.24;
      g.add(fillet);
      nestFactor = 0.96;
      break;
    }

    case 'bacon': {
      const s1 = createBaconStripGeometry(1.34, 0.29, 0.2);
      const m1 = new THREE.Mesh(s1, pal.baconMat);
      m1.position.set(-0.02, 0.035, -0.23);
      m1.rotation.y = 0.28;
      m1.castShadow = true;
      const s2 = createBaconStripGeometry(1.34, 0.29, 1.8);
      const m2 = new THREE.Mesh(s2, pal.baconMat);
      m2.position.set(0.02, 0.056, 0.02);
      m2.rotation.y = -0.22;
      m2.castShadow = true;
      const s3 = createBaconStripGeometry(1.26, 0.27, 3.4);
      const m3 = new THREE.Mesh(s3, pal.baconMat);
      m3.position.set(0.01, 0.074, 0.25);
      m3.rotation.y = 0.14;
      m3.castShadow = true;
      g.add(m1, m2, m3);
      nestFactor = 0.9;
      break;
    }

    case 'patty': {
      const pattyGeo = createJuicyPattyGeometry(0.71, 0.215);
      const patty = new THREE.Mesh(pattyGeo, pal.pattyMat);
      patty.position.y = 0.107;
      patty.castShadow = true;
      patty.receiveShadow = true;
      g.add(patty);
      nestFactor = 0.98;
      break;
    }

    case 'sausage': {
      const sGeo = createCurvedSausageGeometry();
      const capGeo = new THREE.SphereGeometry(0.115, 10, 8);
      for (const oz of [-0.22, 0.22]) {
        const linkGroup = new THREE.Group();
        const link = new THREE.Mesh(sGeo, pal.sausageMat);
        link.castShadow = true;
        linkGroup.add(link);

        for (const cx of [-0.42, 0.42]) {
          const cap = new THREE.Mesh(capGeo, pal.sausageMat);
          cap.position.set(cx, 0, -0.05);
          linkGroup.add(cap);
        }
        linkGroup.scale.setScalar(1.08);
        linkGroup.position.set(0, 0.125, oz);
        linkGroup.rotation.y = oz < 0 ? 0.18 : -0.16;
        g.add(linkGroup);
      }
      nestFactor = 0.95;
      break;
    }

    case 'pickle': {
      const sliceGeo = createCrinkledPickleGeometry(0.245, 0.074);
      const mats = [pal.pickleOuterMat, pal.pickleSliceMat, pal.pickleSliceMat];
      for (const [ox, oz, ry] of [
        [-0.25, -0.19, 0.3],
        [0.25, -0.17, 1.1],
        [-0.19, 0.23, 2.0],
        [0.23, 0.21, 0.7],
      ]) {
        const slice = new THREE.Mesh(sliceGeo, mats);
        slice.position.set(ox, 0.037, oz);
        slice.rotation.y = ry;
        slice.castShadow = true;
        g.add(slice);
      }
      nestFactor = 0.98;
      break;
    }

    case 'bread': {
      const midSlice = buildLoafBreadSlice(pal, 0.71, 0.7, 0.082, true);
      g.add(...midSlice.children);
      nestFactor = 0.95;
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

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.42), pal.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  g.add(shadow);

  const ringGeo = new THREE.RingGeometry(0.54, 0.74, 28);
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

  const model = createIngredientModel(type, pal);
  model.position.y = 0.28;
  model.scale.setScalar(meta.category === 'special' ? 1.32 : 1.22);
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
  } else if (type === 'spilled_sauce') {
    // Glossy dark spilled sauce puddle + tipped sauce bottle hazard
    const mainPuddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.94, 0.06, 22),
      pal.spilledSauceMat,
    );
    mainPuddle.position.y = 0.03;
    mainPuddle.scale.set(1.1, 1, 0.92);
    mainPuddle.receiveShadow = true;
    g.add(mainPuddle);

    for (const [sx, sz, rad] of [
      [-0.58, 0.48, 0.34],
      [0.64, -0.34, 0.3],
      [0.36, 0.56, 0.26],
      [-0.68, -0.24, 0.24],
    ]) {
      const splash = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad * 1.12, 0.05, 14),
        pal.spilledSauceMat,
      );
      splash.position.set(sx, 0.026, sz);
      g.add(splash);
    }

    // Tipped dark bottle lying at edge of spill
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: 0x991b1b,
      roughness: 0.2,
      clearcoat: 0.85,
    });
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.54, 14), bottleMat);
    bottle.rotation.z = Math.PI / 2 - 0.12;
    bottle.rotation.y = 0.45;
    bottle.position.set(-0.48, 0.18, -0.28);
    bottle.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
    );
    cap.rotation.z = -Math.PI / 2;
    cap.rotation.y = 0.45;
    cap.position.set(-0.18, 0.16, -0.14);
    g.add(bottle, cap);

    // Warning bubbles
    for (const [bx, bz, br] of [
      [0.12, 0.08, 0.11],
      [-0.18, 0.26, 0.09],
      [0.34, -0.14, 0.08],
    ]) {
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(br, 10, 8), pal.spilledSauceMat);
      bubble.scale.y = 0.65;
      bubble.position.set(bx, 0.075, bz);
      g.add(bubble);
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
  _anisotropy: number,
  customer?: CustomerProfile,
): {
  group: THREE.Group;
  customerGroup: THREE.Group;
  customerHeadMat: THREE.MeshPhysicalMaterial;
} {
  const group = new THREE.Group();
  const shirtColor = customer?.shirtColor ?? 0x0ea5e9;
  const skinColor = customer?.skinColor ?? 0xfdba74;

  // Bold checkered finish line directly on the runway surface (unobstructed view of the Giant Face!)
  const checker = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.06, 2.2), pal.finishMat);
  checker.position.y = 0.035;
  checker.receiveShadow = true;
  group.add(checker);

  // Sleek low side pylons framing the finish line without blocking the face
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.28 });
  const pylonTipMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.2 });
  for (const px of [-4.05, 4.05]) {
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.5, 14), pylonMat);
    pylon.position.set(px, 0.75, 0);
    pylon.castShadow = true;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), pylonTipMat);
    orb.position.set(px, 1.62, 0);
    group.add(pylon, orb);
  }

  // Festive floating balloons flanking far sides so the Giant Hungry Man's face stays 100% clear
  const balloonColors = [0xf472b6, 0x38bdf8, 0xfacc15, 0xa855f7];
  const strMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const [bx, bz, cIdx] of [
    [-5.8, -1.5, 0],
    [-6.6, -6.5, 1],
    [5.8, -1.5, 2],
    [6.6, -6.5, 3],
  ] as const) {
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.0, 6), strMat);
    str.position.set(bx, 1.5, bz);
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
    bal.position.set(bx, 3.2, bz);
    bal.castShadow = true;
    group.add(str, bal);
  }

  // =========================================================================
  // GIANT HUNGRY CARTOON MAN (Colossal Hero Face at Far End of Runway!)
  // Directly facing the player, large head occupying upper background,
  // big round white eyes + dark pupils, large nose, large pink lips,
  // very wide-open mouth with visible dark interior & funny hungry expression.
  // =========================================================================
  const customerGroup = new THREE.Group();
  customerGroup.position.set(0, -1.4, -10.5);
  customerGroup.scale.setScalar(3.4);

  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColor,
    roughness: 0.48,
    fog: false,
  });
  const customerHeadMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    roughness: 0.34,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    sheen: 0.24,
    sheenColor: new THREE.Color(0xffedd5),
    fog: false,
  });

  // Broad Upper Shoulders & Neck emerging above the ocean horizon
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.9, 1.8, 24), shirtMat);
  torso.position.y = 0.0;
  torso.receiveShadow = true;
  customerGroup.add(torso);

  for (const sx of [-1.62, 1.62]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), shirtMat);
    shoulder.position.set(sx, 0.65, 0);
    customerGroup.add(shoulder);
  }

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.14, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, fog: false }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.92, 0.06);
  customerGroup.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.68, 18), customerHeadMat);
  neck.position.set(0, 1.15, 0.04);
  customerGroup.add(neck);

  // EXTREMELY LARGE BALD CARTOON HEAD
  const headGroup = new THREE.Group();
  headGroup.name = 'customerHead';
  headGroup.position.set(0, 2.75, 0.16);

  const cranium = new THREE.Mesh(createSculptedCartoonHeadGeo(1.72), customerHeadMat);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  // Large cartoon ears with inner shells
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: 0xf4a28c,
    roughness: 0.52,
    fog: false,
  });
  for (const ex of [-1.78, 1.78]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), customerHeadMat);
    ear.scale.set(0.62, 1.15, 0.78);
    ear.position.set(ex, 0.08, -0.08);
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), earInnerMat);
    earInner.scale.set(0.46, 0.9, 0.58);
    earInner.position.set(ex * 0.98, 0.08, 0.03);
    headGroup.add(ear, earInner);
  }

  // Warm Rosy Cheeks (puff during chewing)
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.45,
    fog: false,
  });
  for (const [cx, name] of [
    [-1.02, 'leftCheek'],
    [1.02, 'rightCheek'],
  ] as const) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), cheekMat);
    cheek.name = name;
    cheek.scale.set(1.24, 0.82, 0.52);
    cheek.position.set(cx, -0.14, 1.38);
    headGroup.add(cheek);
  }

  // Smooth bald cranium (no hair dome, no head-covering hats; keep subtle face-only personality touches)
  const hairHex = customer?.hairColor ?? 0x3b1f0e;
  const accentHex = customer?.capColor ?? 0xf97316;
  const accessory = customer?.accessory ?? 'none';

  const hairMat = new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.65,
    fog: false,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.34,
    metalness: accessory === 'monocle' ? 0.55 : 0.12,
    fog: false,
  });

  if (accessory === 'glasses') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, fog: false });
    for (const gx of [-0.6, 0.6]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 8, 22), frameMat);
      ring.position.set(gx, 0.42, 1.76);
      headGroup.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.07), frameMat);
    bridge.position.set(0, 0.44, 1.78);
    headGroup.add(bridge);
  } else if (accessory === 'monocle') {
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 8, 22), accMat);
    goldRing.position.set(0.6, 0.42, 1.78);
    headGroup.add(goldRing);
  } else if (accessory === 'mustache') {
    for (const side of [-1, 1]) {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.48, 6, 10), hairMat);
      stache.rotation.z = side * 1.18;
      stache.position.set(side * 0.38, -0.14, 1.76);
      headGroup.add(stache);
    }
  } else if (accessory === 'goatee') {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.56, 12), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -1.26, 1.15);
    headGroup.add(beard);
  }

  // BIG ROUND WHITE EYES WITH DARK PUPILS & THICK EYEBROWS
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.08,
    clearcoat: 0.9,
    fog: false,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090d16, fog: false });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const browMat = new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.6,
    fog: false,
  });

  for (const [side, eyeName, gazeName, lidName, lowLidName, browName] of [
    [-0.6, 'leftEye', 'leftGaze', 'leftUpperLid', 'leftLowerLid', 'leftBrow'],
    [0.6, 'rightEye', 'rightGaze', 'rightUpperLid', 'rightLowerLid', 'rightBrow'],
  ] as const) {
    const eyePivot = new THREE.Group();
    eyePivot.name = eyeName;
    eyePivot.position.set(side, 0.42, 1.38);

    const gazePivot = new THREE.Group();
    gazePivot.name = gazeName;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), scleraMat);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), pal.humanIrisMat);
    iris.position.z = 0.23;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), pupilMat);
    pupil.position.z = 0.305;
    const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glintMat);
    glintMain.position.set(0.08, 0.085, 0.395);
    const glintSub = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), glintMat);
    glintSub.position.set(-0.065, -0.05, 0.395);
    gazePivot.add(sclera, iris, pupil, glintMain, glintSub);

    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.442, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      customerHeadMat,
    );
    upperLid.name = lidName;
    upperLid.rotation.x = -Math.PI * 0.49;

    const lowerLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      customerHeadMat,
    );
    lowerLid.name = lowLidName;
    lowerLid.rotation.x = Math.PI * 0.49;

    // Glossy watery eye glisten droplet for exaggerated hungry look
    const tearMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.85,
      fog: false,
    });
    const wateryTear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), tearMat);
    wateryTear.name = side < 0 ? 'wateryTearL' : 'wateryTearR';
    wateryTear.scale.set(1.3, 0.72, 0.8);
    wateryTear.position.set(side < 0 ? -0.15 : 0.15, -0.24, 0.36);

    eyePivot.add(gazePivot, upperLid, lowerLid, wateryTear);
    headGroup.add(eyePivot);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.56, 6, 10), browMat);
    brow.name = browName;
    brow.rotation.z = Math.PI / 2;
    brow.position.set(side, 0.96, 1.44);
    headGroup.add(brow);
  }

  // LONG CARTOON NOSE
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(skinColor).lerp(new THREE.Color(0xf97316), 0.22).getHex(),
    roughness: 0.34,
    clearcoat: 0.24,
    fog: false,
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 16), noseMat);
  nose.name = 'nose';
  nose.scale.set(1.18, 1.04, 1.54);
  nose.position.set(0, 0.04, 1.78);
  nose.castShadow = true;
  headGroup.add(nose);

  const nostrilMat = new THREE.MeshBasicMaterial({ color: 0x7c2d12, fog: false });
  for (const nx of [-0.16, 0.16]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), nostrilMat);
    nostril.scale.set(1.1, 0.55, 0.8);
    nostril.position.set(nx, -0.11, 1.86);
    headGroup.add(nostril);
  }

  // VERY WIDE-OPEN MOUTH + VISIBLE DARK MOUTH INTERIOR + OVERSIZED PINK LIPS
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 22, 18),
    pal.humanInnerMouthMat,
  );
  mouthCavity.name = 'mouthCavity';
  mouthCavity.scale.set(1.18, 1.08, 0.94);
  mouthCavity.position.set(0, -0.58, 1.05);
  headGroup.add(mouthCavity);

  const uvula = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pal.humanTongueMat);
  uvula.scale.set(0.85, 1.4, 0.85);
  uvula.position.set(0, -0.38, 0.65);
  headGroup.add(uvula);

  const upperLip = new THREE.Mesh(
    createCartoonLipArcGeometry(0.84, 0.17, 0.17, 0.34),
    pal.humanLipMat,
  );
  upperLip.name = 'upperLip';
  upperLip.position.set(0, -0.25, 1.49);
  headGroup.add(upperLip);

  const upperTeeth = createTeethRow(pal, 8, 0.64, 0.26, 0.15);
  upperTeeth.name = 'upperTeeth';
  upperTeeth.position.set(0, -0.36, 1.34);
  headGroup.add(upperTeeth);

  // Articulated Lower Jaw + Oversized Pink Lower Lip + Teeth + Tongue
  const jawGroup = new THREE.Group();
  jawGroup.name = 'jawGroup';
  jawGroup.position.set(0, -0.36, 0.56);
  // Start wide open in a hilarious hungry expression!
  jawGroup.rotation.x = 0.52;

  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(1.02, 22, 16), customerHeadMat);
  lowerJaw.scale.set(1.12, 0.56, 0.98);
  lowerJaw.position.set(0, -0.5, 0.58);
  lowerJaw.castShadow = true;
  jawGroup.add(lowerJaw);

  const lowerLip = new THREE.Mesh(
    createCartoonLipArcGeometry(0.8, -0.17, 0.17, 0.34),
    pal.humanLipMat,
  );
  lowerLip.name = 'lowerLip';
  lowerLip.position.set(0, -0.21, 0.94);
  jawGroup.add(lowerLip);

  const lowerTeeth = createTeethRow(pal, 8, 0.6, 0.24, 0.13);
  lowerTeeth.position.set(0, -0.16, 0.82);
  jawGroup.add(lowerTeeth);

  const tongue = createSculptedTongue(pal);
  tongue.name = 'tongue';
  tongue.position.set(0, -0.15, 0.72);
  jawGroup.add(tongue);

  // Invisible anchor at the exact mouth opening center for sandwich delivery
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'mouthAnchor';
  mouthAnchor.position.set(0, -0.58, 1.52);
  headGroup.add(mouthAnchor);

  // Anchor above the Giant Bald Man's head for the cartoon food-request thought cloud
  const thoughtCloudAnchor = new THREE.Object3D();
  thoughtCloudAnchor.name = 'thoughtCloudAnchor';
  thoughtCloudAnchor.position.set(0, 2.22, 0.35);
  headGroup.add(thoughtCloudAnchor);

  const mouthBubbleAnchor = new THREE.Object3D();
  mouthBubbleAnchor.name = 'mouthBubbleAnchor';
  mouthBubbleAnchor.position.set(1.42, -0.32, 1.48);
  headGroup.add(mouthBubbleAnchor);

  // Cartoon 3D Steam Puffs for spicy/angry reactions
  const steamGroup = new THREE.Group();
  steamGroup.name = 'steamGroup';
  steamGroup.visible = false;
  const steamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    transparent: true,
    opacity: 0.92,
    fog: false,
  });
  for (const [sx, sy, sz, sr] of [
    [-2.05, 0.55, 0.25, 0.36],
    [-2.42, 0.95, 0.18, 0.44],
    [2.05, 0.55, 0.25, 0.36],
    [2.42, 0.95, 0.18, 0.44],
    [-0.95, 2.25, 0.15, 0.38],
    [0.95, 2.25, 0.15, 0.38],
  ] as const) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(sr, 10, 8), steamMat);
    puff.position.set(sx, sy, sz);
    steamGroup.add(puff);
  }
  headGroup.add(steamGroup);

  // Cartoon 3D Sweat Drops (for spicy chilli reactions)
  const sweatGroup = new THREE.Group();
  sweatGroup.name = 'sweatGroup';
  sweatGroup.visible = false;
  const sweatMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    clearcoat: 1.0,
    fog: false,
  });
  for (const [dx, dy, dz, rz] of [
    [-1.25, 1.05, 1.25, 0.32],
    [1.25, 1.05, 1.25, -0.32],
    [-1.48, 0.55, 1.08, 0.45],
    [1.48, 0.55, 1.08, -0.45],
  ] as const) {
    const drop = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), sweatMat);
    drop.position.set(dx, dy, dz);
    drop.rotation.z = rz;
    sweatGroup.add(drop);
  }
  headGroup.add(sweatGroup);

  // Cartoon 3D Flame Cones (for spicy chilli reactions)
  const flameGroup = new THREE.Group();
  flameGroup.name = 'flameGroup';
  flameGroup.visible = false;
  const outerFlameGeo = new THREE.ConeGeometry(0.32, 0.95, 10);
  const innerFlameGeo = new THREE.ConeGeometry(0.18, 0.58, 8);
  for (const [fx, fy, fz, rz] of [
    [-1.95, 0.6, 0.25, 0.35],
    [1.95, 0.6, 0.25, -0.35],
    [-0.85, 1.95, 0.2, 0.16],
    [0.85, 1.95, 0.2, -0.16],
    [0, 2.15, 0.1, 0],
  ] as const) {
    const fWrap = new THREE.Group();
    fWrap.position.set(fx, fy, fz);
    fWrap.rotation.z = rz;
    const outer = new THREE.Mesh(outerFlameGeo, pal.flameOuterMat);
    outer.position.y = 0.42;
    const inner = new THREE.Mesh(innerFlameGeo, pal.flameCoreMat);
    inner.position.y = 0.28;
    fWrap.add(outer, inner);
    flameGroup.add(fWrap);
  }
  headGroup.add(flameGroup);

  headGroup.add(jawGroup);
  customerGroup.add(headGroup);

  // Articulated Arms & 3D Cartoon Hands
  const buildCartoonArm = (side: -1 | 1, name: string) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(side * 1.98, 0.65, 0.1);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 8, 12), shirtMat);
    upperArm.position.y = -0.45;

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.62, 8, 12), customerHeadMat);
    forearm.position.set(0, -1.05, 0.18);
    forearm.rotation.x = -0.35;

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

  return { group, customerGroup, customerHeadMat };
}
