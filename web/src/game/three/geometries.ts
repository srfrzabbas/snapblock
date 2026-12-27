import * as THREE from 'three';

function createRoundedSquareShape(half: number, radius: number, segments = 12): THREE.Shape {
  const s = new THREE.Shape();
  const r = Math.min(radius, half * 0.9);
  s.moveTo(-half + r, -half);
  s.lineTo(half - r, -half);
  s.absarc(half - r, -half + r, r, -Math.PI / 2, 0, false);
  s.lineTo(half, half - r);
  s.absarc(half - r, half - r, r, 0, Math.PI / 2, false);
  s.lineTo(-half + r, half);
  s.absarc(-half + r, half - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-half, -half + r);
  s.absarc(-half + r, -half + r, r, Math.PI, Math.PI * 1.5, false);
  // Keep segments parameter referenced cleanly for curve smoothness
  void segments;
  return s;
}

/**
 * Remaps ExtrudeGeometry XY UVs cleanly into 0..1 across the block face so
 * procedural normal/roughness/emissive maps align symmetrically on every tile.
 */
function normalizeFaceUVs(geo: THREE.BufferGeometry, span: number): void {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  const half = span * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + half) / span, (y + half) / span);
  }
  uv.needsUpdate = true;
}

/**
 * High-poly beveled jewel block mesh (~1,600+ triangles per block instance, drawn in ONE
 * GPU InstancedMesh call) with multi-stage rounded corners and tangent-space normal support.
 */
export function createHighPolyBlockGeometry(size = 0.9): THREE.BufferGeometry {
  const bevel = size * 0.125;
  const coreHalf = size * 0.5 - bevel;
  const depth = size * 0.62;

  const shape = createRoundedSquareShape(coreHalf, coreHalf * 0.24);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 2,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: bevel * 0.98,
    bevelSize: bevel,
    bevelSegments: 6,
  });

  // Rotate so extrusion axis stands upright along +Y (board sits in XZ plane)
  geo.center();
  normalizeFaceUVs(geo, size);
  geo.rotateX(-Math.PI / 2);

  // Move bottom of block cleanly to Y = 0 so every block seats flush on its socket
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    const minY = geo.boundingBox.min.y;
    geo.translate(0, -minY, 0);
  }

  geo.computeVertexNormals();
  // ExtrudeGeometry is non-indexed by default; computeTangents() requires an index buffer
  // and logs a console error without one. Guard strictly so normal mapping stays error-free
  // (MeshPhysicalMaterial also derives tangent-space basis in the fragment shader when absent).
  if (geo.index && geo.attributes.position && geo.attributes.normal && geo.attributes.uv) {
    geo.computeTangents();
  }
  return geo;
}

/**
 * High-poly recessed architectural socket tile for each of the 64 board slots.
 */
export function createSocketGeometry(size = 0.92): THREE.BufferGeometry {
  const shape = createRoundedSquareShape(size * 0.44, size * 0.08);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-poly faceted octahedral diamond gem sitting above objective cells.
 */
export function createGemGeometry(radius = 0.22): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.001, -radius * 1.15),
    new THREE.Vector2(radius * 0.95, 0.08 * radius),
    new THREE.Vector2(radius * 0.62, radius * 0.72),
    new THREE.Vector2(0.001, radius * 0.85),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-poly extruded 5-pointed golden star mesh for bonus bricks.
 */
export function createStarGeometry(outerR = 0.26, innerR = 0.115): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted double-headed plasma arrow emitter geometry for Laser Bricks.
 * Aligned along the X axis for horizontal ('h') lasers; rotate Y by PI/2 for vertical ('v').
 */
export function createLaserCoreGeometry(length = 0.68): THREE.BufferGeometry {
  const half = length * 0.5;
  const shaft = 0.065;
  const headW = 0.175;
  const headL = 0.18;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half + headL, headW);
  shape.lineTo(-half + headL, shaft);
  shape.lineTo(half - headL, shaft);
  shape.lineTo(half - headL, headW);
  shape.lineTo(half, 0);
  shape.lineTo(half - headL, -headW);
  shape.lineTo(half - headL, -shaft);
  shape.lineTo(-half + headL, -shaft);
  shape.lineTo(-half + headL, -headW);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted crystal shell geometry enclosing frozen 2-hit ice blocks.
 */
export function createIceShellGeometry(size = 0.97): THREE.BufferGeometry {
  const shape = createRoundedSquareShape(size * 0.44, size * 0.1);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.7,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-part precision machined 8×8 arena plinth (frame bezel, recessed floor bed,
 * 4 anodized corner clamps, chamfered emissive light rails, and underside stabilizer ring).
 */
export function createArenaPlinthGroup(
  boardSpan: number,
  frameColor: number,
  accentColor: number,
  bedColor: number,
): {
  group: THREE.Group;
  emissiveRailMat: THREE.MeshStandardMaterial;
  frameMat: THREE.MeshPhysicalMaterial;
  bedMat: THREE.MeshStandardMaterial;
  cornerMat: THREE.MeshPhysicalMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const outerSpan = boardSpan + 0.92;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: frameColor,
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const bedMat = new THREE.MeshStandardMaterial({
    color: bedColor,
    metalness: 0.35,
    roughness: 0.52,
  });
  const cornerMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.9,
  });
  const emissiveRailMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.35,
    metalness: 0.2,
    roughness: 0.2,
  });
  materials.push(frameMat, bedMat, cornerMat, emissiveRailMat);

  // 1. Primary outer beveled chassis
  const outerShape = createRoundedSquareShape(outerSpan * 0.5, 0.56);
  const innerHole = createRoundedSquareShape(boardSpan * 0.5 + 0.08, 0.24);
  outerShape.holes.push(innerHole);

  const rimGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.44,
    curveSegments: 16,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 4,
  });
  rimGeo.center();
  rimGeo.rotateX(-Math.PI / 2);
  rimGeo.translate(0, 0.08, 0);
  geometries.push(rimGeo);

  const rimMesh = new THREE.Mesh(rimGeo, frameMat);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  // 2. Recessed socket bed slab
  const bedShape = createRoundedSquareShape(outerSpan * 0.49, 0.45);
  const bedGeo = new THREE.ExtrudeGeometry(bedShape, {
    depth: 0.24,
    curveSegments: 12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  bedGeo.center();
  bedGeo.rotateX(-Math.PI / 2);
  bedGeo.translate(0, -0.14, 0);
  geometries.push(bedGeo);

  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  bedMesh.receiveShadow = true;
  bedMesh.castShadow = true;
  group.add(bedMesh);

  // 3. Emissive chamfered perimeter light rail (reacts to combo / Fever)
  const railOuter = createRoundedSquareShape(boardSpan * 0.5 + 0.16, 0.28);
  const railInner = createRoundedSquareShape(boardSpan * 0.5 + 0.07, 0.22);
  railOuter.holes.push(railInner);

  const railGeo = new THREE.ExtrudeGeometry(railOuter, {
    depth: 0.07,
    curveSegments: 12,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  railGeo.center();
  railGeo.rotateX(-Math.PI / 2);
  railGeo.translate(0, 0.34, 0);
  geometries.push(railGeo);

  const railMesh = new THREE.Mesh(railGeo, emissiveRailMat);
  group.add(railMesh);

  // 4. Four machined metallic corner anchor caps
  const capShape = createRoundedSquareShape(0.24, 0.07);
  const capGeo = new THREE.ExtrudeGeometry(capShape, {
    depth: 0.16,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  capGeo.center();
  capGeo.rotateX(-Math.PI / 2);
  geometries.push(capGeo);

  const cornerOffset = outerSpan * 0.5 - 0.16;
  const signs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of signs) {
    const cap = new THREE.Mesh(capGeo, cornerMat);
    cap.position.set(sx * cornerOffset, 0.33, sz * cornerOffset);
    cap.castShadow = true;
    group.add(cap);
  }

  // 5. Floating lower emissive halo collar casting colored light onto the planar reflector
  const haloGeo = new THREE.RingGeometry(boardSpan * 0.42, boardSpan * 0.58, 48);
  haloGeo.rotateX(-Math.PI / 2);
  haloGeo.translate(0, -0.32, 0);
  geometries.push(haloGeo);

  const haloMesh = new THREE.Mesh(haloGeo, emissiveRailMat);
  group.add(haloMesh);

  // 6. Four dark structural pedestal feet lifting board subtly above the mirror deck
  const footGeo = new THREE.CylinderGeometry(0.18, 0.34, 0.36, 16);
  geometries.push(footGeo);
  for (const [sx, sz] of signs) {
    const foot = new THREE.Mesh(footGeo, frameMat);
    foot.position.set(sx * (boardSpan * 0.42), -0.44, sz * (boardSpan * 0.42));
    foot.castShadow = true;
    group.add(foot);
  }

  return {
    group,
    emissiveRailMat,
    frameMat,
    bedMat,
    cornerMat,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
