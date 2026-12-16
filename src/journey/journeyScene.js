import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'

import { JOURNEY_SPHERE, MARMARA_GRID } from '../globe/landMask'
import { arcCurve, clamp01, DEG, dotMaterial, gridPositions, spherePositions, toVector } from '../globe/shared'

const FOV = 35
const ARC_SAMPLES = 48
const ARC_LIFT = 0.35
// How far the camera climbs on a flight, as a share of the angle it covers.
const FLIGHT_CLIMB = 0.8
const MAX_PITCH = 30 * DEG
const MARMARA_CENTER = { lat: 40.95, lon: 29.4 }
// Non-active labels closer than this (CSS px) to the active one are hidden.
const LABEL_GAP = 90

const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function markerMaterial(color, mutedColor, pixelRatio) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uColor: { value: color },
      uMuted: { value: mutedColor },
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aStep;
      uniform float uProgress;
      uniform float uPixelRatio;
      varying float vReveal;
      varying float vActive;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float facing = dot(normalize(normalMatrix * position), normalize(-mv.xyz));
        vReveal = smoothstep(aStep - 0.45, aStep - 0.05, uProgress) * smoothstep(-0.1, 0.2, facing);
        vActive = 1.0 - clamp(abs(uProgress - aStep) * 1.6, 0.0, 1.0);
        gl_PointSize = 40.0 * uPixelRatio;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uMuted;
      uniform float uTime;
      varying float vReveal;
      varying float vActive;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.075 + 0.03 * vActive, 0.055 + 0.03 * vActive, d);
        float ring = fract(uTime * 0.55);
        float radius = 0.1 + ring * 0.36;
        float pulse = smoothstep(0.022, 0.0, abs(d - radius)) * (1.0 - ring) * vActive;
        float halo = smoothstep(0.2, 0.08, d) * 0.22 * vActive;
        float alpha = max(max(core, pulse), halo) * vReveal;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(mix(uMuted, uColor, max(vActive, pulse)), alpha);
      }`,
  })
}

// Renders the career route on a dotted globe. views[0] is the overview; views[k + 1]
// frames stops[k]. setProgress(p) takes a value from 0 to views.length - 1.
export function createJourneyScene(container, { stops, views, labels }) {
  let renderer
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  } catch {
    return null
  }

  const styles = getComputedStyle(container)
  const landColor = new Color(styles.getPropertyValue('--profile-muted').trim() || '#dee1ff')
  const accentColor = new Color(styles.getPropertyValue('--profile-foreground').trim() || '#ffffff')
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const pixelRatio = Math.min(window.devicePixelRatio, 2)

  renderer.setPixelRatio(pixelRatio)
  renderer.domElement.setAttribute('aria-hidden', 'true')
  container.prepend(renderer.domElement)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 0.01, 10)
  const tilt = new Group()
  const spin = new Group()
  tilt.add(spin)
  scene.add(tilt)

  const worldGeometry = new BufferGeometry()
  worldGeometry.setAttribute('position', new Float32BufferAttribute(spherePositions(JOURNEY_SPHERE), 3))
  const worldMaterial = dotMaterial({ color: landColor, size: 2.5, pixelRatio, sizeReference: 1.5, sizePower: 0.55 })
  const world = new Points(worldGeometry, worldMaterial)
  spin.add(world)

  const regionGeometry = new BufferGeometry()
  regionGeometry.setAttribute('position', new Float32BufferAttribute(gridPositions(MARMARA_GRID), 3))
  const regionMaterial = dotMaterial({
    color: landColor,
    size: 2.6,
    pixelRatio,
    sizeReference: 0.06,
    sizePower: 0.7,
    maxAlpha: 0.75,
    fadeCenter: toVector(MARMARA_CENTER),
    fadeRadius: 0.024,
  })
  const region = new Points(regionGeometry, regionMaterial)
  spin.add(region)

  const lineMaterial = new LineMaterial({
    color: accentColor,
    linewidth: 1.8,
    transparent: true,
    opacity: 0.95,
    depthTest: false,
  })
  const legs = stops.slice(1).map((stop, index) => {
    const curve = arcCurve(stops[index], stop, ARC_LIFT, ARC_SAMPLES)
    const geometry = new LineGeometry()
    geometry.setPositions(curve.getPoints(ARC_SAMPLES).flatMap((p) => [p.x, p.y, p.z]))
    const line = new Line2(geometry, lineMaterial)
    line.renderOrder = 1
    spin.add(line)
    return { line, geometry }
  })

  const markerGeometry = new BufferGeometry()
  const markerPositions = stops.map((stop) => toVector(stop))
  markerGeometry.setAttribute('position', new Float32BufferAttribute(markerPositions.flatMap((v) => [v.x, v.y, v.z]), 3))
  markerGeometry.setAttribute('aStep', new Float32BufferAttribute(stops.map((_, index) => index + 1), 1))
  const markerMat = markerMaterial(accentColor, landColor, pixelRatio)
  const markers = new Points(markerGeometry, markerMat)
  markers.renderOrder = 2
  spin.add(markers)

  const viewVectors = views.map((view) => toVector(view))
  const projected = new Vector3()
  const cameraTarget = new Vector3(0, 0, 1)
  let width = 0
  let height = 0
  let progress = 0
  let frame = 0
  let visible = false
  const start = performance.now()

  function resize() {
    width = container.clientWidth
    height = container.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // Keep the focused place clear of the card: to the right on wide stages, higher on narrow ones.
    const wide = width >= 640
    camera.setViewOffset(width, height, wide ? -0.16 * width : 0, (wide ? 0.04 : 0.2) * height, width, height)
    lineMaterial.resolution.set(width, height)
  }

  function frameCamera() {
    const last = views.length - 1
    const p = Math.min(Math.max(progress, 0), last)
    const index = Math.min(Math.floor(p), last - 1)
    const t = p - index
    const from = views[index]
    const to = views[index + 1]
    const climb = viewVectors[index].angleTo(viewVectors[index + 1]) * FLIGHT_CLIMB * Math.sin(Math.PI * t)
    const altitude = Math.exp(Math.log(from.altitude) * (1 - t) + Math.log(to.altitude) * t) + climb

    // Rotate the globe so the framed place faces +z, then look at it from above.
    tilt.rotation.x = (from.lat + (to.lat - from.lat) * t) * DEG
    spin.rotation.y = -(from.lon + (to.lon - from.lon) * t) * DEG
    const pitch = MAX_PITCH * smoothstep(0.4, 0.08, altitude)
    camera.position.set(0, -Math.sin(pitch) * altitude, 1 + Math.cos(pitch) * altitude)
    camera.lookAt(cameraTarget)
    camera.near = altitude * 0.15
    camera.far = altitude + 2.5
    camera.updateProjectionMatrix()

    const regionOpacity = 1 - smoothstep(0.1, 0.32, altitude)
    worldMaterial.uniforms.uOpacity.value = smoothstep(0.1, 0.34, altitude)
    regionMaterial.uniforms.uOpacity.value = regionOpacity
    world.visible = worldMaterial.uniforms.uOpacity.value > 0.01
    region.visible = regionOpacity > 0.01
    return regionOpacity
  }

  function placeLabels(regionOpacity) {
    tilt.updateMatrixWorld()
    const placed = labels.map((label, index) => {
      const step = index + 1
      projected.copy(markerPositions[index]).applyMatrix4(spin.matrixWorld).project(camera)
      return {
        label,
        x: ((projected.x + 1) / 2) * width,
        y: ((1 - projected.y) / 2) * height,
        reveal: smoothstep(step - 0.45, step - 0.05, progress),
        active: 1 - clamp01(Math.abs(progress - step) * 1.6),
      }
    })
    const current = placed.reduce((best, item) => (item.active > best.active ? item : best), placed[0])
    placed.forEach((item) => {
      if (!item.label) return
      // Istanbul stops sit too close together to label at world scale or next to the active one.
      const crowded = item !== current && Math.hypot(item.x - current.x, item.y - current.y) < LABEL_GAP && current.active > 0.3
      const opacity = item.reveal * Math.max(item.active, crowded ? 0 : regionOpacity * 0.75)
      item.label.style.transform = `translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px)`
      item.label.style.opacity = opacity.toFixed(2)
      item.label.dataset.active = String(item.active > 0.5)
    })
  }

  function render(time) {
    const regionOpacity = frameCamera()
    const still = reduceMotion.matches
    markerMat.uniforms.uProgress.value = progress
    markerMat.uniforms.uTime.value = still ? 0.45 : (time - start) / 1000

    legs.forEach(({ line, geometry }, index) => {
      const drawn = clamp01(progress - (index + 1))
      line.visible = drawn > 0
      geometry.instanceCount = Math.ceil(drawn * ARC_SAMPLES)
    })

    renderer.render(scene, camera)
    placeLabels(regionOpacity)
  }

  function loop(time) {
    render(time)
    frame = visible && !reduceMotion.matches ? requestAnimationFrame(loop) : 0
  }

  function wake() {
    if (reduceMotion.matches) {
      cancelAnimationFrame(frame)
      frame = 0
      render(performance.now())
    } else if (!frame && visible) {
      frame = requestAnimationFrame(loop)
    }
  }

  const resizeObserver = new ResizeObserver(() => {
    resize()
    render(performance.now())
  })
  resizeObserver.observe(container)

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })
  intersectionObserver.observe(container)
  reduceMotion.addEventListener('change', wake)

  resize()
  render(performance.now())

  return {
    setProgress(value) {
      progress = value
      if (reduceMotion.matches) render(performance.now())
    },
    dispose() {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      reduceMotion.removeEventListener('change', wake)
      scene.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
