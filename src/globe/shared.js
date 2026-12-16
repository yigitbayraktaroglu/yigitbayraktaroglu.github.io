import { CatmullRomCurve3, ShaderMaterial, Vector3 } from 'three'

import { DEG } from './math'

export { clamp01, DEG, easeInOut } from './math'

// lat/lon (degrees) to a point on a sphere; lat 0, lon 0 faces +z.
export function toVector({ lat, lon }, radius = 1) {
  const phi = lat * DEG
  const lambda = lon * DEG
  return new Vector3(Math.cos(phi) * Math.sin(lambda), Math.sin(phi), Math.cos(phi) * Math.cos(lambda)).multiplyScalar(radius)
}

function decode(mask) {
  return Uint8Array.from(atob(mask), (c) => c.charCodeAt(0))
}

const isSet = (bytes, i) => bytes[i >> 3] & (1 << (i & 7))

// Land points of a Fibonacci-sphere mask, in the order scripts/generate-land-masks.mjs uses.
export function spherePositions({ count, mask }) {
  const bytes = decode(mask)
  const golden = Math.PI * (3 - Math.sqrt(5))
  const positions = []
  for (let i = 0; i < count; i++) {
    if (!isSet(bytes, i)) continue
    let lon = ((i * golden) % (2 * Math.PI)) / DEG
    if (lon > 180) lon -= 360
    const v = toVector({ lat: Math.asin(1 - ((i + 0.5) * 2) / count) / DEG, lon })
    positions.push(v.x, v.y, v.z)
  }
  return positions
}

export function gridPositions({ latMin, lonMin, latStep, lonStep, rows, cols, mask }, radius = 1) {
  const bytes = decode(mask)
  const positions = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (!isSet(bytes, row * cols + col)) continue
      const v = toVector({ lat: latMin + row * latStep, lon: lonMin + (col + (row % 2) / 2) * lonStep }, radius)
      positions.push(v.x, v.y, v.z)
    }
  }
  return positions
}

// Great-circle arc from one place to another, lifted off the surface by lift × arc angle.
export function arcCurve(from, to, lift, samples = 32) {
  const a = toVector(from)
  const b = toVector(to)
  const angle = a.angleTo(b)
  const points = []
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const p = a.clone().multiplyScalar(Math.sin((1 - t) * angle))
      .add(b.clone().multiplyScalar(Math.sin(t * angle)))
      .divideScalar(Math.sin(angle))
    points.push(p.multiplyScalar(1 + lift * angle * Math.sin(Math.PI * t)))
  }
  return new CatmullRomCurve3(points)
}

// Round dots that fade on the far side of the globe. sizeReference is the camera distance
// at which a dot is uSize CSS pixels wide.
// sizePower < 1 grows dots less than the zoom when the camera comes closer.
export function dotMaterial({ color, size, pixelRatio, sizeReference, sizePower = 1, minAlpha = 0.07, maxAlpha = 0.82, fadeCenter = null, fadeRadius = 0 }) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: color },
      uSize: { value: size },
      uPixelRatio: { value: pixelRatio },
      uSizeReference: { value: sizeReference },
      uOpacity: { value: 1 },
      uFadeCenter: { value: fadeCenter ?? new Vector3() },
      uFadeRadius: { value: fadeRadius },
    },
    vertexShader: /* glsl */ `
      uniform float uSize;
      uniform float uPixelRatio;
      uniform float uSizeReference;
      uniform vec3 uFadeCenter;
      uniform float uFadeRadius;
      varying float vFacing;
      varying float vEdge;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFacing = dot(normalize(normalMatrix * position), normalize(-mv.xyz));
        vEdge = uFadeRadius > 0.0 ? smoothstep(uFadeRadius, uFadeRadius * 0.55, distance(position, uFadeCenter)) : 1.0;
        gl_PointSize = uSize * uPixelRatio * pow(uSizeReference / -mv.z, ${sizePower.toFixed(3)});
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vFacing;
      varying float vEdge;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float facing = mix(${minAlpha.toFixed(3)}, ${maxAlpha.toFixed(3)}, smoothstep(-0.15, 0.5, vFacing));
        gl_FragColor = vec4(uColor, smoothstep(0.5, 0.32, d) * facing * vEdge * uOpacity);
      }`,
  })
}
