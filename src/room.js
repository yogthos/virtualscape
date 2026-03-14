import * as THREE from 'three'

// Room dimensions
const W = 10, H = 5, D = 10
const HW = W / 2 // 5
const HH = H / 2 // 2.5

// --- Helpers ---

function box(w, h, d, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
}

function placed(mesh, x, y, z) {
  mesh.position.set(x, y, z)
  return mesh
}

function shadowCaster(mesh) {
  mesh.castShadow = true
  return mesh
}

function shadowReceiver(mesh) {
  mesh.receiveShadow = true
  return mesh
}

// --- Materials ---

function createMaterials() {
  const m = (color, roughness = 0.9, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })

  return {
    floor:     m(0x7A5C3A, 0.85, 0.05),
    wall:      m(0xF2E6D9, 0.95),
    ceiling:   m(0xFAF7F2, 0.95),
    baseboard: m(0x3D2B1F, 0.6, 0.05),
    darkWood:  m(0x3D2B1F, 0.6, 0.05),
    lightWood: m(0xB08040, 0.7, 0.05),
    deskTop:   m(0x8B6914, 0.65, 0.05),
    fabric:    m(0x3B5E4A, 0.95),
    cushion:   m(0x4A6E55, 0.95),
    rug:       m(0x8B3A3A, 0.95),
    rugBorder: m(0x5C2828, 0.95),
    metal:     m(0x999999, 0.3, 0.8),
    lampShade: new THREE.MeshStandardMaterial({
      color: 0xFFF8DC, roughness: 0.9,
      emissive: 0xFFF0C0, emissiveIntensity: 0.4,
      side: THREE.DoubleSide,
    }),
    sky:       new THREE.MeshBasicMaterial({ color: 0x87CEEB }),
    mountain:  new THREE.MeshBasicMaterial({ color: 0x4A6B5A }),
    cloud:     new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.6 }),
    plant:     m(0x228B22, 0.8),
    pot:       m(0xB5651D, 0.75),
    frame:     m(0x2F1B0E, 0.5, 0.05),
    painting1: new THREE.MeshBasicMaterial({ color: 0x1E3A5F }),
    painting2: new THREE.MeshBasicMaterial({ color: 0x6B3A2A }),
  }
}

// --- Room structure ---

function buildShell(group, mat) {
  // Floor
  const floor = placed(box(W + 0.4, 0.2, D + 0.4, mat.floor), 0, -0.1, -D / 2)
  shadowReceiver(floor)
  group.add(floor)

  // Ceiling
  group.add(placed(box(W + 0.4, 0.15, D + 0.4, mat.ceiling), 0, H + 0.075, -D / 2))

  // Back wall
  const back = placed(box(W + 0.4, H, 0.2, mat.wall), 0, HH, -D - 0.1)
  shadowReceiver(back)
  group.add(back)

  // Left wall
  const left = placed(box(0.2, H, D + 0.4, mat.wall), -HW - 0.1, HH, -D / 2)
  shadowReceiver(left)
  group.add(left)

  // Right wall
  const right = placed(box(0.2, H, D + 0.4, mat.wall), HW + 0.1, HH, -D / 2)
  shadowReceiver(right)
  group.add(right)

  // Baseboards
  const bbH = 0.2, bbD = 0.06
  group.add(placed(box(W, bbH, bbD, mat.baseboard), 0, bbH / 2, -D + bbD / 2))         // back
  group.add(placed(box(bbD, bbH, D, mat.baseboard), -HW + bbD / 2, bbH / 2, -D / 2))   // left
  group.add(placed(box(bbD, bbH, D, mat.baseboard), HW - bbD / 2, bbH / 2, -D / 2))    // right

  // Crown molding
  const cmH = 0.1, cmD = 0.08
  group.add(placed(box(W, cmH, cmD, mat.baseboard), 0, H - cmH / 2, -D + cmD / 2))
  group.add(placed(box(cmD, cmH, D, mat.baseboard), -HW + cmD / 2, H - cmH / 2, -D / 2))
  group.add(placed(box(cmD, cmH, D, mat.baseboard), HW - cmD / 2, H - cmH / 2, -D / 2))

  // Floor planks (subtle lines on the floor for texture)
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x6E5030, roughness: 0.9 })
  for (let i = -4; i <= 4; i++) {
    const line = placed(box(0.02, 0.01, D, plankMat), i * 1.1, 0.01, -D / 2)
    group.add(line)
  }
}

// --- Furniture ---

function addBookshelf(group, mat) {
  const shelf = new THREE.Group()

  // Frame
  const shelfW = 2.0, shelfH = 3.8, shelfD = 0.5
  // Sides
  shelf.add(placed(shadowCaster(box(0.06, shelfH, shelfD, mat.darkWood)), -shelfW / 2, shelfH / 2, 0))
  shelf.add(placed(shadowCaster(box(0.06, shelfH, shelfD, mat.darkWood)), shelfW / 2, shelfH / 2, 0))
  // Top
  shelf.add(placed(shadowCaster(box(shelfW + 0.06, 0.06, shelfD, mat.darkWood)), 0, shelfH, 0))
  // Back
  shelf.add(placed(box(shelfW, shelfH, 0.04, mat.darkWood), 0, shelfH / 2, -shelfD / 2 + 0.02))

  // 5 shelf boards
  for (let i = 0; i < 5; i++) {
    const y = 0.05 + i * 0.95
    shelf.add(placed(box(shelfW, 0.05, shelfD, mat.darkWood), 0, y, 0))
  }

  // Books on each shelf
  const bookColors = [
    0xCC3333, 0x2244AA, 0x33AA55, 0xDDAA22,
    0xAA33AA, 0x33AAAA, 0x996633, 0x663399,
    0xDD6633, 0x3366DD, 0x88AA33, 0xAA4444,
  ]
  const rng = mulberry32(42) // deterministic random

  for (let s = 0; s < 4; s++) {
    const shelfY = 0.1 + s * 0.95
    let bx = -shelfW / 2 + 0.08
    while (bx < shelfW / 2 - 0.15) {
      const bw = 0.06 + rng() * 0.06
      const bh = 0.55 + rng() * 0.35
      const color = bookColors[Math.floor(rng() * bookColors.length)]
      const bookMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
      const book = placed(shadowCaster(box(bw, bh, shelfD * 0.7, bookMat)), bx + bw / 2, shelfY + bh / 2, 0.04)
      shelf.add(book)
      bx += bw + 0.01 + rng() * 0.02
    }
  }

  shelf.position.set(-4.6, 0, -6)
  shelf.rotation.y = Math.PI / 2
  group.add(shelf)
}

function addDesk(group, mat) {
  const desk = new THREE.Group()
  const tw = 2.0, td = 0.8, th = 0.06
  const legH = 0.75, legW = 0.06

  // Table top
  desk.add(placed(shadowCaster(box(tw, th, td, mat.deskTop)), 0, legH + th / 2, 0))

  // Legs
  const lx = tw / 2 - 0.1, lz = td / 2 - 0.1
  desk.add(placed(shadowCaster(box(legW, legH, legW, mat.darkWood)), -lx, legH / 2, -lz))
  desk.add(placed(shadowCaster(box(legW, legH, legW, mat.darkWood)), lx, legH / 2, -lz))
  desk.add(placed(shadowCaster(box(legW, legH, legW, mat.darkWood)), -lx, legH / 2, lz))
  desk.add(placed(shadowCaster(box(legW, legH, legW, mat.darkWood)), lx, legH / 2, lz))

  // Small monitor/laptop on desk
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x111111, roughness: 0.4, metalness: 0.6,
  })
  desk.add(placed(box(0.6, 0.4, 0.03, screenMat), -0.2, legH + th + 0.22, -0.15))
  // Screen base
  desk.add(placed(box(0.2, 0.02, 0.15, screenMat), -0.2, legH + th + 0.01, -0.1))

  // Mug on desk
  const mugMat = new THREE.MeshStandardMaterial({ color: 0xEEEEEE, roughness: 0.5 })
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 12), mugMat)
  mug.position.set(0.5, legH + th + 0.05, 0.1)
  shadowCaster(mug)
  desk.add(mug)

  desk.position.set(3.5, 0, -8.5)
  group.add(desk)

  // Desk chair
  addChair(group, mat, 3.5, 0, -7.5)
}

function addChair(group, mat, x, y, z) {
  const chair = new THREE.Group()
  const seatH = 0.45

  // Seat
  chair.add(placed(shadowCaster(box(0.5, 0.06, 0.5, mat.darkWood)), 0, seatH, 0))
  // Back
  chair.add(placed(shadowCaster(box(0.5, 0.5, 0.05, mat.darkWood)), 0, seatH + 0.28, -0.22))
  // Legs
  for (const lx of [-0.2, 0.2]) {
    for (const lz of [-0.2, 0.2]) {
      chair.add(placed(shadowCaster(box(0.04, seatH, 0.04, mat.darkWood)), lx, seatH / 2, lz))
    }
  }

  chair.position.set(x, y, z)
  group.add(chair)
}

function addSofa(group, mat) {
  const sofa = new THREE.Group()
  const sw = 2.4, sd = 0.9, seatH = 0.4, backH = 0.5, armW = 0.2

  // Seat cushion
  sofa.add(placed(shadowCaster(box(sw, 0.15, sd, mat.cushion)), 0, seatH, 0))
  // Base
  sofa.add(placed(shadowCaster(box(sw + armW * 2, seatH - 0.15, sd, mat.fabric)), 0, (seatH - 0.15) / 2, 0))
  // Back
  sofa.add(placed(shadowCaster(box(sw, backH, 0.18, mat.fabric)), 0, seatH + backH / 2, -sd / 2 + 0.09))
  // Arms
  sofa.add(placed(shadowCaster(box(armW, backH * 0.7, sd, mat.fabric)), -sw / 2 - armW / 2, seatH + backH * 0.35, 0))
  sofa.add(placed(shadowCaster(box(armW, backH * 0.7, sd, mat.fabric)), sw / 2 + armW / 2, seatH + backH * 0.35, 0))

  // Throw pillows
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xCCAA55, roughness: 0.95 })
  sofa.add(placed(shadowCaster(box(0.35, 0.35, 0.12, pillowMat)), -0.7, seatH + 0.3, -0.25))
  const pillowMat2 = new THREE.MeshStandardMaterial({ color: 0x886644, roughness: 0.95 })
  sofa.add(placed(shadowCaster(box(0.3, 0.3, 0.12, pillowMat2)), 0.8, seatH + 0.27, -0.2))

  sofa.position.set(-0.5, 0, -5)
  group.add(sofa)
}

function addCoffeeTable(group, mat) {
  const table = new THREE.Group()
  const tw = 1.2, td = 0.6, th = 0.04, legH = 0.35

  // Top
  table.add(placed(shadowCaster(box(tw, th, td, mat.lightWood)), 0, legH + th / 2, 0))
  // Legs
  const lx = tw / 2 - 0.08, lz = td / 2 - 0.08
  for (const x of [-lx, lx]) {
    for (const z of [-lz, lz]) {
      table.add(placed(shadowCaster(box(0.04, legH, 0.04, mat.lightWood)), x, legH / 2, z))
    }
  }

  // A book lying flat on the table
  const bookMat = new THREE.MeshStandardMaterial({ color: 0x1A4060, roughness: 0.85 })
  table.add(placed(box(0.25, 0.03, 0.18, bookMat), -0.15, legH + th + 0.015, 0))

  // Small vase on table
  const vaseMat = new THREE.MeshStandardMaterial({ color: 0x4488AA, roughness: 0.3, metalness: 0.1 })
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.06, 0.15, 12),
    vaseMat,
  )
  vase.position.set(0.25, legH + th + 0.075, -0.05)
  shadowCaster(vase)
  table.add(vase)

  table.position.set(0, 0, -2.5)
  group.add(table)
}

function addRug(group, mat) {
  // Main rug
  const rug = placed(box(3.5, 0.02, 3.0, mat.rug), 0, 0.01, -3.5)
  shadowReceiver(rug)
  group.add(rug)

  // Rug border
  const bw = 0.08
  group.add(placed(box(3.5 + bw * 2, 0.025, bw, mat.rugBorder), 0, 0.013, -3.5 + 1.5 + bw / 2))
  group.add(placed(box(3.5 + bw * 2, 0.025, bw, mat.rugBorder), 0, 0.013, -3.5 - 1.5 - bw / 2))
  group.add(placed(box(bw, 0.025, 3.0, mat.rugBorder), 1.75 + bw / 2, 0.013, -3.5))
  group.add(placed(box(bw, 0.025, 3.0, mat.rugBorder), -1.75 - bw / 2, 0.013, -3.5))
}

function addLamps(group, mat) {
  // Pendant lamp hanging from ceiling
  const pendant = new THREE.Group()
  // Wire
  pendant.add(placed(box(0.01, 1.2, 0.01, mat.metal), 0, H - 0.6, 0))
  // Shade (cone)
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.25, 0.2, 16, 1, true),
    mat.lampShade,
  )
  shade.position.set(0, H - 1.3, 0)
  pendant.add(shade)
  // Bulb
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xFFF5DD }),
  )
  bulb.position.set(0, H - 1.35, 0)
  pendant.add(bulb)

  pendant.position.set(0, 0, -4)
  group.add(pendant)

  // Pendant point light (no shadow — only directional light casts shadows for perf)
  const pendantLight = new THREE.PointLight(0xFFE8C8, 15, 12, 1.5)
  pendantLight.position.set(0, H - 1.4, -4)
  group.add(pendantLight)

  // Floor lamp near sofa
  const floorLamp = new THREE.Group()
  // Base
  floorLamp.add(placed(shadowCaster(box(0.25, 0.03, 0.25, mat.metal)), 0, 0.015, 0))
  // Pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6, 8), mat.metal)
  pole.position.set(0, 0.83, 0)
  shadowCaster(pole)
  floorLamp.add(pole)
  // Shade
  const floorShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, 0.25, 16, 1, true),
    mat.lampShade,
  )
  floorShade.position.set(0, 1.75, 0)
  floorLamp.add(floorShade)

  floorLamp.position.set(2.0, 0, -4.5)
  group.add(floorLamp)

  // Floor lamp light (no shadow for perf)
  const floorLight = new THREE.PointLight(0xFFE8C8, 8, 8, 1.5)
  floorLight.position.set(2.0, 1.7, -4.5)
  group.add(floorLight)
}

function addBackWindow(group, mat) {
  // Window opening in back wall — a bright rectangle suggesting daylight
  const winW = 3.0, winH = 2.5
  const winY = 1.5 // bottom of window
  const winZ = -D + 0.01

  // Sky panel
  group.add(placed(box(winW, winH, 0.02, mat.sky), 0, winY + winH / 2, winZ))

  // Mountains silhouette (triangular shapes)
  const mtGeo = new THREE.BufferGeometry()
  const verts = new Float32Array([
    -1.5, 0, 0, -0.3, 1.0, 0, 0.5, 0, 0,    // mountain 1
    -0.2, 0, 0, 0.6, 1.3, 0, 1.5, 0, 0,      // mountain 2
    0.3, 0, 0, 1.2, 0.7, 0, 1.8, 0, 0,        // mountain 3
  ])
  mtGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3))
  mtGeo.computeVertexNormals()
  const mountains = new THREE.Mesh(mtGeo, mat.mountain)
  mountains.position.set(0, winY, winZ + 0.01)
  group.add(mountains)

  // Clouds (simple ellipsoids)
  for (const [cx, cy, sx] of [[0.5, 2.0, 0.4], [-0.8, 1.8, 0.3], [1.2, 2.2, 0.25]]) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(sx, 8, 6), mat.cloud)
    cloud.scale.set(1, 0.4, 1)
    cloud.position.set(cx, winY + cy, winZ + 0.02)
    group.add(cloud)
  }

  // Window frame around the opening
  const frameW = 0.1
  // top
  group.add(placed(box(winW + frameW * 2, frameW, 0.08, mat.darkWood), 0, winY + winH + frameW / 2, winZ + 0.04))
  // bottom (sill)
  group.add(placed(box(winW + frameW * 2, frameW, 0.15, mat.darkWood), 0, winY - frameW / 2, winZ + 0.06))
  // left
  group.add(placed(box(frameW, winH + frameW * 2, 0.08, mat.darkWood), -winW / 2 - frameW / 2, winY + winH / 2, winZ + 0.04))
  // right
  group.add(placed(box(frameW, winH + frameW * 2, 0.08, mat.darkWood), winW / 2 + frameW / 2, winY + winH / 2, winZ + 0.04))
  // Cross divider (horizontal)
  group.add(placed(box(winW, 0.04, 0.05, mat.darkWood), 0, winY + winH / 2, winZ + 0.03))
  // Cross divider (vertical)
  group.add(placed(box(0.04, winH, 0.05, mat.darkWood), 0, winY + winH / 2, winZ + 0.03))

  // Directional light simulating sunlight from the window
  const sunLight = new THREE.DirectionalLight(0xFFF5E6, 1.5)
  sunLight.position.set(0, 4, -D + 2)
  sunLight.target.position.set(0, 0, -D / 2)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.setScalar(1024)
  sunLight.shadow.camera.left = -6
  sunLight.shadow.camera.right = 6
  sunLight.shadow.camera.top = 6
  sunLight.shadow.camera.bottom = -1
  sunLight.shadow.camera.near = 0.5
  sunLight.shadow.camera.far = 15
  sunLight.shadow.radius = 4
  group.add(sunLight)
  group.add(sunLight.target)
}

function addWallArt(group, mat) {
  // Painting on right wall
  const pw = 0.8, ph = 0.6, fd = 0.04
  const painting = new THREE.Group()
  // Frame
  painting.add(placed(box(pw + fd * 2, ph + fd * 2, 0.03, mat.frame), 0, 0, 0))
  // Canvas
  painting.add(placed(box(pw, ph, 0.02, mat.painting1), 0, 0, 0.015))
  painting.position.set(HW - 0.05, 2.8, -4)
  painting.rotation.y = -Math.PI / 2
  group.add(painting)

  // Second painting (smaller, different color)
  const painting2 = new THREE.Group()
  painting2.add(placed(box(0.5 + fd * 2, 0.7 + fd * 2, 0.03, mat.frame), 0, 0, 0))
  painting2.add(placed(box(0.5, 0.7, 0.02, mat.painting2), 0, 0, 0.015))
  painting2.position.set(HW - 0.05, 2.5, -7)
  painting2.rotation.y = -Math.PI / 2
  group.add(painting2)
}

function addWindowFrame(group, mat) {
  // Foreground window frame — the thick border at the viewer-facing opening.
  // This is the most important element for the parallax illusion: it sits
  // in front of the screen plane (z > 0) so it moves OPPOSITE to the room
  // contents, creating a strong depth cue.

  const frameThick = 0.4    // how thick the frame is (depth toward viewer)
  const frameWidth = 0.35   // width of the frame border
  const z = frameThick / 2  // centered on z=0..frameThick

  // We create a frame that's slightly larger than the visible room opening.
  // The exact visible area depends on the viewer's position and screen aspect,
  // but the room is W=10 wide and H=5 tall, so we make the frame match.
  const fw = HW + frameWidth  // outer half-width
  const fh = H + frameWidth   // outer height

  // Top beam
  group.add(placed(shadowCaster(box(fw * 2, frameWidth, frameThick, mat.darkWood)),
    0, H + frameWidth / 2, z))

  // Bottom beam (window sill — slightly deeper)
  const sill = placed(shadowCaster(box(fw * 2, frameWidth, frameThick + 0.15, mat.darkWood)),
    0, -frameWidth / 2, z + 0.075)
  group.add(sill)

  // Left beam
  group.add(placed(shadowCaster(box(frameWidth, fh, frameThick, mat.darkWood)),
    -HW - frameWidth / 2, H / 2, z))

  // Right beam
  group.add(placed(shadowCaster(box(frameWidth, fh, frameThick, mat.darkWood)),
    HW + frameWidth / 2, H / 2, z))
}

function addPlant(group, mat) {
  // Small potted plant on the window sill (extreme foreground)
  const plant = new THREE.Group()

  // Pot (tapered cylinder)
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.06, 0.12, 10),
    mat.pot,
  )
  pot.position.set(0, 0.06, 0)
  shadowCaster(pot)
  plant.add(pot)

  // Soil
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10),
    new THREE.MeshStandardMaterial({ color: 0x3D2B1F, roughness: 1.0 }),
  )
  soil.position.set(0, 0.12, 0)
  plant.add(soil)

  // Leaves (several small spheres arranged upward)
  for (const [lx, ly, lz, s] of [
    [0, 0.22, 0, 0.07],
    [0.05, 0.19, 0.03, 0.05],
    [-0.04, 0.20, -0.03, 0.055],
    [0.03, 0.25, -0.02, 0.045],
    [-0.02, 0.26, 0.02, 0.04],
  ]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(s, 6, 5), mat.plant)
    leaf.position.set(lx, ly, lz)
    shadowCaster(leaf)
    plant.add(leaf)
  }

  // Position on window sill, in the foreground
  plant.position.set(3.0, 0.0, 0.5)
  group.add(plant)

  // Second plant on opposite side
  const plant2 = plant.clone()
  plant2.position.set(-3.5, 0.0, 0.45)
  plant2.scale.set(0.8, 1.1, 0.8)
  group.add(plant2)
}

// --- Lighting ---

function addLighting(scene) {
  // Warm ambient fill
  scene.add(new THREE.AmbientLight(0xFFF0E0, 0.35))

  // Hemisphere light for soft sky/ground gradient
  scene.add(new THREE.HemisphereLight(0xB0C4DE, 0x8B7355, 0.25))
}

// --- Deterministic pseudo-random (for book colors) ---

function mulberry32(seed) {
  let s = seed | 0
  return function () {
    s = (s + 0x6D2B79F5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- Public API ---

export function createRoom(scene, renderer) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.BasicShadowMap

  const mat = createMaterials()
  const room = new THREE.Group()

  buildShell(room, mat)
  addBookshelf(room, mat)
  addDesk(room, mat)
  addSofa(room, mat)
  addCoffeeTable(room, mat)
  addRug(room, mat)
  addLamps(room, mat)
  addBackWindow(room, mat)
  addWallArt(room, mat)
  addWindowFrame(room, mat)
  addPlant(room, mat)

  scene.add(room)
  addLighting(scene)

  // Subtle depth fog
  scene.fog = new THREE.FogExp2(0xE8DDD0, 0.025)

  return room
}

// Room constants exported for camera setup
export const ROOM_WIDTH = W
export const ROOM_HEIGHT = H
export const ROOM_DEPTH = D
