import { useEffect, useRef } from 'react'

import { clamp01, easeInOut } from '@/globe/math'

const MORPH_SCROLL = 0.55 // of the viewport height
const LOGO_REM = 1.6
const LOGO_WEIGHT = 790

const lerp = (a, b, t) => a + (b - a) * t

// A copy of the hero name that, as the page scrolls, slides to the top-left corner and
// shrinks into the "YB." logo. The real <h1> stays in place for assistive technology.
export default function Brand() {
  const linkRef = useRef(null)
  const firstRef = useRef(null)
  const lastRef = useRef(null)
  const yRef = useRef(null)
  const bRef = useRef(null)
  const dotRef = useRef(null)

  useEffect(() => {
    const title = document.getElementById('portfolio-title')
    const lastName = title?.querySelector('span')
    if (!title || !lastName) return
    const root = document.documentElement
    root.classList.add('has-brand')
    let frame = 0

    function update() {
      frame = 0
      const style = getComputedStyle(title)
      const rem = parseFloat(getComputedStyle(root).fontSize)
      const titleSize = parseFloat(style.fontSize)
      const titleWeight = parseFloat(style.fontWeight)
      const headerHeight = parseFloat(getComputedStyle(root).getPropertyValue('--header-height')) * rem || 68
      const lineHeight = parseFloat(style.lineHeight) / titleSize || 0.96
      const scrollY = window.scrollY
      const morph = easeInOut(clamp01(scrollY / (window.innerHeight * MORPH_SCROLL)))
      const scale = lerp(1, (LOGO_REM * rem) / titleSize, morph)

      // Start: where each line of the real title is, in page coordinates.
      const first = title.getBoundingClientRect()
      const last = lastName.getBoundingClientRect()
      // End: the logo, centred in a header-height strip at the top of the viewport.
      const endY = scrollY + (headerHeight - LOGO_REM * rem * lineHeight) / 2
      const endX = first.left
      const yWidth = yRef.current.offsetWidth * ((LOGO_REM * rem) / titleSize)

      const settled = morph >= 1
      linkRef.current.dataset.settled = String(settled)
      const place = (element, startX, startY, endLeft) => {
        const x = lerp(startX, endLeft, morph)
        const y = lerp(startY + scrollY, endY, morph) - (settled ? scrollY : 0)
        element.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
      }
      firstRef.current.style.fontSize = lastRef.current.style.fontSize = `${titleSize}px`
      firstRef.current.style.fontWeight = lastRef.current.style.fontWeight = String(lerp(titleWeight, LOGO_WEIGHT, morph))
      place(firstRef.current, first.left, first.top, endX)
      place(lastRef.current, last.left, last.top, endX + yWidth)

      const rest = String(1 - clamp01(morph * 2.2))
      for (const element of linkRef.current.querySelectorAll('.brand-rest')) element.style.opacity = rest
      dotRef.current.style.left = `${bRef.current.offsetWidth}px`
      dotRef.current.style.opacity = String(clamp01((morph - 0.6) / 0.4))
      linkRef.current.style.pointerEvents = morph > 0.9 ? 'auto' : 'none'
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    document.fonts?.ready.then(schedule)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      root.classList.remove('has-brand')
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  return (
    <a className="brand" href="#" ref={linkRef} aria-label="Yigit Bayraktaroglu, back to top">
      <span className="brand-line" ref={firstRef} aria-hidden="true">
        <span ref={yRef}>Y</span><span className="brand-rest">igit</span>
      </span>
      <span className="brand-line brand-last" ref={lastRef} aria-hidden="true">
        <span ref={bRef}>B</span><span className="brand-rest">ayraktaroglu</span><span className="brand-dot" ref={dotRef}>.</span>
      </span>
    </a>
  )
}
