import { useEffect, useRef, useState } from 'react'
import { Menu, Moon, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    function update(event) {
      if (!document.documentElement.dataset.theme) {
        document.documentElement.classList.toggle('dark', event.matches)
        setDark(event.matches)
      }
    }
    system.addEventListener('change', update)
    return () => system.removeEventListener('change', update)
  }, [])

  function toggle() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    document.documentElement.classList.toggle('dark', next === 'dark')
    setDark(next === 'dark')
    try {
      localStorage.setItem('portfolio-theme', next)
    } catch {
      // The preference still applies for this visit when storage is unavailable.
    }
  }

  return (
    <Button variant="outline" size="icon" className="header-control" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  )
}

function ReadingProgress() {
  const track = useRef(null)

  useEffect(() => {
    const page = document.documentElement
    let frame = 0

    function update() {
      const range = page.scrollHeight - page.clientHeight
      const progress = range > 0 ? Math.min(1, Math.max(0, page.scrollTop / range)) : 0
      track.current.style.transform = `scaleX(${progress})`
      frame = 0
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    const observer = new ResizeObserver(schedule)
    observer.observe(document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    schedule()

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      cancelAnimationFrame(frame)
    }
  }, [])

  return <div ref={track} className="reading-progress" aria-hidden="true" />
}

// links: [{ href, label, id? }]; id names the element to focus after picking it from the mobile menu.
export default function SiteHeader({ links, homeHref = '#' }) {
  const menuTrigger = useRef(null)
  const focusAfterClosing = useRef(null)

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="page-width header-inner">
          <a className="wordmark" href={homeHref} aria-label={homeHref === '#' ? 'Yigit Bayraktaroglu, back to top' : 'Yigit Bayraktaroglu, home'}>YB<span aria-hidden="true">.</span></a>
          <nav className="desktop-nav" aria-label="Portfolio sections">
            {links.map(({ href, label }) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <div className="header-actions">
            <ThemeButton />
            <div className="mobile-nav">
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button ref={menuTrigger} variant="outline" size="icon" className="header-control" aria-label="Portfolio sections">
                    <Menu aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="section-menu"
                  onEscapeKeyDown={() => { focusAfterClosing.current = menuTrigger.current }}
                  onCloseAutoFocus={(event) => {
                    if (focusAfterClosing.current) {
                      event.preventDefault()
                      focusAfterClosing.current.focus({ preventScroll: true })
                      focusAfterClosing.current = null
                    }
                  }}
                >
                  <DropdownMenuGroup>
                    {links.map(({ id, href, label }) => (
                      <DropdownMenuItem key={href} asChild onSelect={() => { focusAfterClosing.current = id ? document.getElementById(id) : null }}>
                        <a href={href}>{label}</a>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
        <ReadingProgress />
      </header>
    </>
  )
}
