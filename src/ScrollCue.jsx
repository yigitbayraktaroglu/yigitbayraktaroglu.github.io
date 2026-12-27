import { useEffect, useRef } from 'react'
import { ArrowDown } from 'lucide-react'

const CUE_HEIGHT = 65 // px, of the plain version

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
      // becomes a solid pill floating over it, so it is always on the first screen.
      const below = panel ? panel.getBoundingClientRect().bottom + window.scrollY + 20 : 0
      cue.toggleAttribute('data-pill', below + CUE_HEIGHT + 16 > window.innerHeight)
      const fade = Math.min(window.scrollY / (window.innerHeight * 0.18), 1)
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
      <ArrowDown className="scroll-cue-arrow" aria-hidden="true" />
    </a>
  )
}
