import { useEffect, useRef } from 'react'

// A quiet hint at the bottom of the first screen that the page goes on: the globe journey
// starts below. It fades out as soon as the visitor starts scrolling.
export default function ScrollCue() {
  const ref = useRef(null)

  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      const cue = ref.current
      const panel = document.querySelector('.profile-panel')
      if (!cue) return
      // On short or narrow screens the profile card reaches the bottom edge; there the cue
      // follows the page just below the card instead of sitting on top of it.
      const below = panel ? panel.getBoundingClientRect().bottom + window.scrollY + 20 : 0
      const fits = below + cue.offsetHeight + 16 <= window.innerHeight
      const fadeFrom = fits ? 0 : Math.max(0, below + cue.offsetHeight - window.innerHeight) + window.innerHeight * 0.2
      cue.style.top = fits ? '' : `${below - window.scrollY}px`
      cue.toggleAttribute('data-inline', !fits)
      const fade = Math.min(Math.max(window.scrollY - fadeFrom, 0) / (window.innerHeight * (fits ? 0.18 : 0.3)), 1)
      cue.style.opacity = String(1 - fade)
      cue.toggleAttribute('inert', fade >= 1)
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  return (
    <a className="scroll-cue" href="#summary" ref={ref}>
      <span className="scroll-cue-text">Scroll to start the journey</span>
      <span className="scroll-cue-track" aria-hidden="true"><span /></span>
    </a>
  )
}
