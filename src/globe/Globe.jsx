import { useEffect, useRef } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'

import { HERO_SPHERE } from './landMask'
import { arcCurve, clamp01, DEG, dotMaterial, easeInOut, spherePositions, toVector } from './shared'

const ISTANBUL = { lat: 41.01, lon: 28.98 }
const VIENNA = { lat: 48.21, lon: 16.37 }
const ARC_SEGMENTS = 64
const ARC_RADIAL = 6
const ARC_LIFT = 0.32
const DRAW_DELAY = 0.5
const DRAW_TIME = 1.6
const PULSE_TIME = 2.4
const CAMERA_DISTANCE = 2.65

function createMarker(city, color, scene) {
  const group = new Group()
  const surface = toVector(city, 1.002)
  group.position.copy(surface)
  group.lookAt(surface.clone().multiplyScalar(2))
  const dot = new Mesh(new SphereGeometry(0.016, 16, 16), new MeshBasicMaterial({ color }))
  const ring = new Mesh(
    new RingGeometry(0.028, 0.036, 40),
    new MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
  )
  group.add(dot, ring)
  scene.add(group)
  return { group, ring }
}

export default function Globe() {
  const containerRef = useRef(null)
  const labelRefs = useRef([])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let renderer
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    } catch {
      return
    }

    const styles = getComputedStyle(container)
    const landColor = new Color(styles.getPropertyValue('--profile-muted').trim() || '#dee1ff')
    const accentColor = new Color(styles.getPropertyValue('--profile-foreground').trim() || '#ffffff')
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.domElement.setAttribute('aria-hidden', 'true')
    container.prepend(renderer.domElement)

    const scene = new Scene()
    const camera = new PerspectiveCamera(30, 1, 0.1, 20)
    camera.position.set(0, 0, CAMERA_DISTANCE)

    // tilt brings the cities' latitude to the front; spin turns their longitude to face the camera.
    const tilt = new Group()
    const spin = new Group()
    const center = { lat: (ISTANBUL.lat + VIENNA.lat) / 2, lon: (ISTANBUL.lon + VIENNA.lon) / 2 }
    tilt.position.y = -0.32
    tilt.rotation.x = (center.lat - 14) * DEG
    tilt.add(spin)
    scene.add(tilt)

    const pointGeometry = new BufferGeometry()
    pointGeometry.setAttribute('position', new Float32BufferAttribute(spherePositions(HERO_SPHERE), 3))
    const pointMaterial = dotMaterial({
      color: landColor,
      size: 4.2,
      pixelRatio: renderer.getPixelRatio(),
      sizeReference: CAMERA_DISTANCE,
    })
    spin.add(new Points(pointGeometry, pointMaterial))

    const rim = new Mesh(
      new SphereGeometry(1, 64, 64),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uColor: { value: landColor } },
        vertexShader: /* glsl */ `
          varying float vRim;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vRim = 1.0 - max(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)), 0.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          varying float vRim;
          void main() { gl_FragColor = vec4(uColor, pow(vRim, 3.0) * 0.45); }`,
      }),
    )
    spin.add(rim)

    const curve = arcCurve(ISTANBUL, VIENNA, ARC_LIFT, 24)
    const arcGeometry = new TubeGeometry(curve, ARC_SEGMENTS, 0.0055, ARC_RADIAL, false)
    const arc = new Mesh(arcGeometry, new MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.95 }))
    spin.add(arc)

    const pulse = new Mesh(
      new SphereGeometry(0.014, 12, 12),
      new MeshBasicMaterial({ color: accentColor, transparent: true }),
    )
    spin.add(pulse)

    const markers = [createMarker(ISTANBUL, landColor, spin), createMarker(VIENNA, accentColor, spin)]

    const baseSpin = -center.lon * DEG
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
    const projected = new Vector3()
    const toCamera = new Vector3()
    let width = 0
    let height = 0
    let frame = 0
    let visible = true
    const start = performance.now()

    function resize() {
      width = container.clientWidth
      height = container.clientHeight
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    function placeLabels() {
      markers.forEach(({ group }, index) => {
        const label = labelRefs.current[index]
        if (!label) return
        group.getWorldPosition(projected)
        toCamera.copy(camera.position).sub(projected)
        const facing = toCamera.dot(projected) > 0
        projected.project(camera)
        const x = ((projected.x + 1) / 2) * width
        const y = ((1 - projected.y) / 2) * height
        label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
        label.style.opacity = facing ? '1' : '0'
      })
    }

    function render(time) {
      const still = reduceMotion.matches
      const elapsed = still ? 1e3 : (time - start) / 1000

      pointer.x += (pointer.tx - pointer.x) * 0.06
      pointer.y += (pointer.ty - pointer.y) * 0.06
      spin.rotation.y = baseSpin + (still ? 0 : Math.sin(elapsed * 0.18) * 0.16) + pointer.x * 0.22
      tilt.rotation.z = pointer.y * -0.05

      const drawn = easeInOut(clamp01((elapsed - DRAW_DELAY) / DRAW_TIME))
      arcGeometry.setDrawRange(0, Math.ceil(drawn * ARC_SEGMENTS) * ARC_RADIAL * 6)

      const pulseT = elapsed - DRAW_DELAY - DRAW_TIME
      if (still || pulseT < 0) {
        pulse.visible = false
      } else {
        const t = (pulseT % PULSE_TIME) / PULSE_TIME
        pulse.visible = true
        pulse.position.copy(curve.getPointAt(easeInOut(clamp01(t * 1.4))))
        pulse.material.opacity = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28
      }

      markers.forEach(({ ring }, index) => {
        const t = still ? 0.35 : ((elapsed * 0.6 + index * 0.5) % 1)
        ring.scale.setScalar(0.6 + t * 1.6)
        ring.material.opacity = (1 - t) * 0.9
      })

      renderer.render(scene, camera)
      placeLabels()
    }

    function loop(time) {
      render(time)
      frame = visible && !reduceMotion.matches ? requestAnimationFrame(loop) : 0
    }

    function wake() {
      if (!frame && visible && !reduceMotion.matches) frame = requestAnimationFrame(loop)
      else if (reduceMotion.matches) render(performance.now())
    }

    function onPointerMove(event) {
      const rect = container.getBoundingClientRect()
      pointer.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.ty = ((event.clientY - rect.top) / rect.height) * 2 - 1
      wake()
    }

    function onPointerLeave() {
      pointer.tx = 0
      pointer.ty = 0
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

    const panel = container.closest('.profile-panel') ?? container
    panel.addEventListener('pointermove', onPointerMove)
    panel.addEventListener('pointerleave', onPointerLeave)
    reduceMotion.addEventListener('change', wake)

    resize()
    wake()

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      panel.removeEventListener('pointermove', onPointerMove)
      panel.removeEventListener('pointerleave', onPointerLeave)
      reduceMotion.removeEventListener('change', wake)
      scene.traverse((object) => {
        object.geometry?.dispose()
        object.material?.dispose()
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div className="profile-globe" ref={containerRef} aria-hidden="true">
      {['Istanbul', 'Vienna'].map((name, index) => (
        <span className="globe-label" data-city={name.toLowerCase()} key={name} ref={(node) => { labelRefs.current[index] = node }}>
          {name}
        </span>
      ))}
    </div>
  )
}
