import { BufferGeometry, Float32BufferAttribute, Group, Points, ShaderMaterial, Vector3 } from 'three'

import { clamp01, DEG, easeInOut } from '../globe/math'
import { toVector } from '../globe/shared'

const COUNT = 1800
const PLAYERS = 22
const BALL = PLAYERS
const TRAIL = 6
const SPECIAL = PLAYERS + 1 + TRAIL
const TRACKED = [1, 4, 8, 13, 17, 20]

// Approximate courses of Istanbul's main motorways and the three Bosphorus bridges
// (lat, lon). Only meant to read as traffic over the city, not as a map.
const ROADS = [
  [[40.99, 28.8], [41.0, 28.88], [41.04, 28.95], [41.068, 28.995], [41.047, 29.034], [41.03, 29.075], [41.0, 29.1], [40.965, 29.11], [40.925, 29.16], [40.895, 29.21], [40.88, 29.26]],
  [[41.06, 28.7], [41.075, 28.82], [41.085, 28.95], [41.09, 29.03], [41.091, 29.061], [41.085, 29.095], [41.04, 29.14], [40.99, 29.2], [40.93, 29.29], [40.86, 29.36], [40.8, 29.43]],
  [[41.15, 28.75], [41.19, 28.9], [41.2, 29.05], [41.202, 29.112], [41.17, 29.2], [41.1, 29.3], [41.0, 29.4], [40.9, 29.45]],
  [[40.99, 29.03], [40.96, 29.08], [40.92, 29.13], [40.88, 29.2], [40.85, 29.3], [40.8, 29.4], [40.77, 29.55], [40.76, 29.75], [40.765, 29.94]],
  [[41.01, 28.98], [40.995, 29.01], [40.985, 29.03]],
]

// Deterministic randomness so the shapes look the same on every visit.
function random(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function frameAt({ lat, lon }) {
  const up = toVector({ lat, lon })
  const east = new Vector3(Math.cos(lon * DEG), 0, -Math.sin(lon * DEG))
  const north = new Vector3().crossVectors(up, east)
  return { origin: up, up, east, north }
}

function write(out, i, origin, east, north, up, x, y, z) {
  out[i * 3] = origin.x + east.x * x + north.x * y + up.x * z
  out[i * 3 + 1] = origin.y + east.y * x + north.y * y + up.y * z
  out[i * 3 + 2] = origin.z + east.z * x + north.z * y + up.z * z
}

function polyline(points, lift) {
  const vectors = points.map(([lat, lon]) => toVector({ lat, lon: lon - 360 }, lift))
  const lengths = [0]
  for (let i = 1; i < vectors.length; i++) lengths.push(lengths[i - 1] + vectors[i].distanceTo(vectors[i - 1]))
  const total = lengths.at(-1)
  return {
    total,
    at(u, target) {
      const d = u * total
      let i = 1
      while (i < lengths.length - 1 && lengths[i] < d) i++
      const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1])
      return target.copy(vectors[i - 1]).lerp(vectors[i], t)
    },
  }
}

// Pitch markings in a unit pitch: x along the length (-0.5…0.5), y across (-0.32…0.32).
function pitchMarkings(count) {
  const segments = []
  const rect = (x0, y0, x1, y1) => segments.push([x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0])
  rect(-0.5, -0.32, 0.5, 0.32)
  segments.push([0, -0.32, 0, 0.32])
  for (const side of [-1, 1]) {
    rect(side * 0.5, -0.2, side * 0.34, 0.2)
    rect(side * 0.5, -0.09, side * 0.445, 0.09)
  }
  const circle = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2
    const b = ((i + 1) / 24) * Math.PI * 2
    return [Math.cos(a) * 0.09, Math.sin(a) * 0.09, Math.cos(b) * 0.09, Math.sin(b) * 0.09]
  })
  segments.push(...circle)
  const lengths = segments.map(([x0, y0, x1, y1]) => Math.hypot(x1 - x0, y1 - y0))
  const total = lengths.reduce((a, b) => a + b, 0)
  const points = []
  segments.forEach(([x0, y0, x1, y1], s) => {
    const n = Math.max(2, Math.round((lengths[s] / total) * count))
    for (let i = 0; i < n; i++) points.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n])
  })
  while (points.length < count) points.push([0, 0])
  return points.slice(0, count)
}

function signShape(count, rand) {
  // Warning triangle: a thick border band plus an exclamation mark, in a unit square.
  const corners = [[0, 0.5], [-0.52, -0.4], [0.52, -0.4]]
  const inside = (x, y, shrink) => {
    const c = corners.map(([cx, cy]) => [cx * shrink, cy * shrink + 0.033 * (1 - shrink)])
    const sign = (p, a, b) => (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1])
    const d1 = sign([x, y], c[0], c[1])
    const d2 = sign([x, y], c[1], c[2])
    const d3 = sign([x, y], c[2], c[0])
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))
  }
  const points = []
  const markCount = Math.round(count * 0.18)
  while (points.length < count - markCount) {
    const x = rand() * 1.1 - 0.55
    const y = rand() * 0.95 - 0.42
    if (inside(x, y, 1) && !inside(x, y, 0.72)) points.push([x, y, 1])
  }
  while (points.length < count) {
    const x = (rand() - 0.5) * 0.07
    const bar = rand() < 0.78
    const y = bar ? 0.2 - rand() * 0.32 : -0.2 + (rand() - 0.5) * 0.06
    points.push([x, y, 1])
  }
  return points
}

// One cloud of dots for the projects chapter. update() blends the shape of the step before
// and after the current progress, each dot leaving with a small delay of its own.
export function createProjectCloud({ scenes, sceneSteps, muted, accent, pixelRatio }) {
  const rand = random(7)
  const frames = scenes.map((scene) => frameAt(scene.anchor))
  const sizes = scenes.map((scene) => scene.altitude * 0.38)

  const roads = ROADS.map((points) => polyline(points, 1.0004))
  const roadTotal = roads.reduce((sum, road) => sum + road.total, 0)
  const traffic = Array.from({ length: COUNT }, () => {
    let pick = rand() * roadTotal
    let road = 0
    while (pick > roads[road].total && road < roads.length - 1) pick -= roads[road++].total
    return { road, start: rand(), direction: rand() < 0.5 ? -1 : 1, speed: 0.012 + rand() * 0.02, bright: rand() < 0.35 }
  })
  const markings = pitchMarkings(COUNT - SPECIAL)
  const sign = signShape(COUNT, rand)
  const noise = Array.from({ length: COUNT }, () => [rand() - 0.5, rand() - 0.5, rand() - 0.5])
  const clusters = Array.from({ length: 4 }, (_, c) => [Math.cos(c * 1.7 + 0.4) * 0.3, Math.sin(c * 2.3) * 0.22 + 0.05, Math.sin(c * 1.1) * 0.2])
  const words = Array.from({ length: COUNT }, (_, i) => ({
    cluster: i % 4,
    offset: [(rand() + rand() + rand() - 1.5) * 0.09, (rand() + rand() + rand() - 1.5) * 0.09, (rand() + rand() + rand() - 1.5) * 0.09],
    scatter: [rand() - 0.5, (rand() - 0.5) * 0.7, rand() - 0.5],
    size: 1.6 + rand() * 2.2,
  }))
  const delays = Array.from({ length: COUNT }, () => rand())
  const players = Array.from({ length: PLAYERS }, (_, j) => {
    const team = j < 11 ? -1 : 1
    const k = j % 11
    const line = k === 0 ? 0.45 : k < 5 ? 0.3 : k < 9 ? 0.13 : 0.02
    const spread = k === 0 ? 0 : k < 5 ? (k - 2.5) * 0.13 : k < 9 ? (k - 6.5) * 0.14 : (k - 9.5) * 0.16
    return { team, x: team * -line, y: spread, phase: rand() * 6.28, rate: 0.35 + rand() * 0.4 }
  })

  const shapes = {
    traffic(out, size, tone, time) {
      const point = new Vector3()
      traffic.forEach((car, i) => {
        const u = (((car.start + car.direction * car.speed * time) % 1) + 1) % 1
        roads[car.road].at(u, point)
        out[i * 3] = point.x
        out[i * 3 + 1] = point.y
        out[i * 3 + 2] = point.z
        size[i] = car.bright ? 3.2 : 2.5
        tone[i] = car.bright ? 1 : 0.45
      })
    },
    sign(out, size, tone, time, active, index) {
      const { origin, up, east, north } = frames[index]
      const s = sizes[index]
      const scatter = (1 - clamp01((active - 0.35) / 0.55)) * 0.5
      sign.forEach(([x, y], i) => {
        const [nx, ny, nz] = noise[i]
        const shimmer = Math.sin(time * 2 + i) * 0.004
        write(out, i, origin, east, north, up, (x + nx * scatter + shimmer) * s, (nz * scatter) * s, (y + 0.08 + ny * scatter) * s)
        size[i] = 2.3
        tone[i] = 0.4 + 0.6 * (1 - scatter * 2)
      })
    },
    pitch(out, size, tone, time, active, index) {
      const { origin, up, east, north } = frames[index]
      const length = sizes[index] * 1.05
      players.forEach((player, j) => {
        const x = player.x + Math.sin(time * player.rate + player.phase) * 0.05 + Math.sin(time * 0.21) * 0.06 * player.team * -1
        const y = player.y + Math.cos(time * player.rate * 0.8 + player.phase) * 0.04
        write(out, j, origin, east, north, up, x * length, y * length, 0)
        size[j] = 7.5
        tone[j] = player.team < 0 ? 1 : 0.05
      })
      for (let k = 0; k <= TRAIL; k++) {
        const t = time - k * 0.09
        const x = Math.sin(t * 0.53) * 0.36
        const y = Math.sin(t * 0.91 + 1) * 0.2
        write(out, BALL + k, origin, east, north, up, x * length, y * length, 0)
        size[BALL + k] = k === 0 ? 4.5 : 3.2 - k * 0.35
        tone[BALL + k] = 1
      }
      markings.forEach(([x, y], m) => {
        const i = SPECIAL + m
        write(out, i, origin, east, north, up, x * length, y * length, 0)
        size[i] = 2.3
        tone[i] = 0.6
      })
    },
    text(out, size, tone, time, active, index) {
      const { origin, up, east, north } = frames[index]
      const s = sizes[index] * 1.2
      const gather = clamp01((active - 0.3) / 0.6)
      words.forEach((word, i) => {
        const c = clusters[word.cluster]
        const drift = Math.sin(time * 0.4 + i) * 0.01
        const x = word.scatter[0] + (c[0] + word.offset[0] - word.scatter[0]) * gather + drift
        const y = word.scatter[1] + (c[1] + word.offset[1] - word.scatter[1]) * gather
        const z = word.scatter[2] + (c[2] + word.offset[2] - word.scatter[2]) * gather
        write(out, i, origin, east, north, up, x * s, z * s, (y + 0.15) * s)
        size[i] = word.size
        tone[i] = gather > 0.5 ? (word.cluster % 2 ? 1 : 0.3) : 0.6
      })
    },
  }
  const order = scenes.map((scene) => shapes[scene.kind])

  const geometry = new BufferGeometry()
  const position = new Float32BufferAttribute(new Float32Array(COUNT * 3), 3)
  const size = new Float32BufferAttribute(new Float32Array(COUNT), 1)
  const tone = new Float32BufferAttribute(new Float32Array(COUNT), 1)
  geometry.setAttribute('position', position)
  geometry.setAttribute('aSize', size)
  geometry.setAttribute('aTone', tone)
  const buffers = [0, 1].map(() => ({ position: new Float32Array(COUNT * 3), size: new Float32Array(COUNT), tone: new Float32Array(COUNT) }))

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uMuted: { value: muted }, uAccent: { value: accent }, uOpacity: { value: 0 }, uPixelRatio: { value: pixelRatio } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aTone;
      uniform float uPixelRatio;
      varying float vTone;
      void main() {
        vTone = aTone;
        gl_PointSize = aSize * uPixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uMuted;
      uniform vec3 uAccent;
      uniform float uOpacity;
      varying float vTone;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.3, d) * mix(0.55, 0.95, vTone) * uOpacity;
        gl_FragColor = vec4(mix(uMuted, uAccent, vTone), alpha);
      }`,
  })
  const cloud = new Points(geometry, material)
  cloud.renderOrder = 4
  cloud.frustumCulled = false

  // Detection boxes that follow a few players on the pitch.
  const boxGeometry = new BufferGeometry()
  const boxPosition = new Float32BufferAttribute(new Float32Array(TRACKED.length * 3), 3)
  boxGeometry.setAttribute('position', boxPosition)
  const boxMaterial = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uColor: { value: accent }, uOpacity: { value: 0 }, uPixelRatio: { value: pixelRatio } },
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      void main() {
        gl_PointSize = 22.0 * uPixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        vec2 p = abs(gl_PointCoord - 0.5);
        float edge = max(p.x, p.y);
        float frame = step(0.42, edge) * step(edge, 0.48);
        float corner = step(0.3, min(p.x, p.y) + 0.12);
        float alpha = frame * max(corner, 0.35) * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor, alpha);
      }`,
  })
  const boxes = new Points(boxGeometry, boxMaterial)
  boxes.renderOrder = 5
  boxes.frustumCulled = false

  const object = new Group()
  object.add(cloud, boxes)
  const pitchIndex = scenes.findIndex((scene) => scene.kind === 'pitch')
  const first = sceneSteps[0]
  const last = sceneSteps.at(-1)
  const smooth = (edge0, edge1, x) => {
    const t = clamp01((x - edge0) / (edge1 - edge0))
    return t * t * (3 - 2 * t)
  }

  return {
    object,
    update(progress, time) {
      const opacity = smooth(first - 0.6, first - 0.1, progress) * (1 - smooth(last + 0.1, last + 0.6, progress))
      material.uniforms.uOpacity.value = opacity
      object.visible = opacity > 0.01
      if (!object.visible) return

      const relative = Math.min(Math.max(progress - first, 0), scenes.length - 1)
      const index = Math.min(Math.floor(relative), scenes.length - 2)
      const t = relative - index
      const actives = sceneSteps.map((step) => 1 - clamp01(Math.abs(progress - step) * 1.6))
      ;[index, index + 1].forEach((sceneIndex, b) => {
        const buffer = buffers[b]
        order[sceneIndex](buffer.position, buffer.size, buffer.tone, time, actives[sceneIndex], sceneIndex)
      })

      const [from, to] = buffers
      for (let i = 0; i < COUNT; i++) {
        const k = easeInOut(clamp01((t - delays[i] * 0.35) / 0.65))
        for (let c = 0; c < 3; c++) position.array[i * 3 + c] = from.position[i * 3 + c] + (to.position[i * 3 + c] - from.position[i * 3 + c]) * k
        size.array[i] = from.size[i] + (to.size[i] - from.size[i]) * k
        tone.array[i] = from.tone[i] + (to.tone[i] - from.tone[i]) * k
      }
      position.needsUpdate = size.needsUpdate = tone.needsUpdate = true

      boxMaterial.uniforms.uOpacity.value = smooth(0.55, 0.95, actives[pitchIndex]) * opacity
      boxes.visible = boxMaterial.uniforms.uOpacity.value > 0.01
      if (boxes.visible) {
        const drawn = position.array
        TRACKED.forEach((player, j) => boxPosition.setXYZ(j, drawn[player * 3], drawn[player * 3 + 1], drawn[player * 3 + 2]))
        boxPosition.needsUpdate = true
      }
    },
  }
}
