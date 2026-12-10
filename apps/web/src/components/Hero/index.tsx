import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { HERO_SLIDES, type HeroSlide } from '../../lib/config'
import './hero.scss'

const INTERVAL_MS = 6000

/** Full-bleed hero: scroll-snap slides with a headline and calls to action. Pauses on hover/focus; static for reduced-motion users. */
export default function Hero({ slides = HERO_SLIDES }: { slides?: HeroSlide[] }) {
  const track = useRef<HTMLDivElement>(null)
  const paused = useRef(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (slides.length < 2) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      const el = track.current
      if (!el || paused.current) return
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
      el.scrollTo({
        left: atEnd ? 0 : el.scrollLeft + el.clientWidth,
        behavior: 'smooth',
      })
    }, INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [slides.length])

  const onScroll = () => {
    const el = track.current
    if (el?.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth))
  }
  const goTo = (i: number) =>
    track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div className="hero__track" ref={track} onScroll={onScroll}>
        {slides.map((slide, i) => (
          <div
            className="hero__slide"
            key={slide.title}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
          >
            <img
              className="hero__image"
              src={slide.image}
              alt=""
              loading={i === 0 ? 'eager' : 'lazy'}
            />
            <div className="hero__content container">
              <h2 className="hero__title">{slide.title}</h2>
              <p className="hero__text">{slide.text}</p>
              <div className="hero__actions">
                {slide.actions.map((a) => (
                  <Link key={a.label} to={a.to} className={`btn btn--${a.style}`}>
                    {a.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="hero__dots container">
          {slides.map((slide, i) => (
            <button
              key={slide.title}
              type="button"
              className="hero__dot"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === active}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
