import { useEffect, useRef } from 'react'
import { CAROUSEL_IMAGES } from '../../lib/config'
import './carousel.scss'

const INTERVAL_MS = 3000

/** CSS scroll-snap carousel with autoplay; pauses on hover/focus and is static for reduced-motion users. */
export default function Carousel({ images = CAROUSEL_IMAGES }: { images?: string[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const paused = useRef(false)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      const el = ref.current
      if (!el || paused.current) return
      const slide = el.firstElementChild as HTMLElement | null
      if (!slide) return
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4
      el.scrollTo({
        left: atEnd ? 0 : el.scrollLeft + slide.clientWidth,
        behavior: 'smooth',
      })
    }, INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div
      className="carousel"
      ref={ref}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured"
      tabIndex={0}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      {images.map((src, i) => (
        <div
          className="carousel__slide"
          key={src}
          aria-roledescription="slide"
          aria-label={`${i + 1} of ${images.length}`}
        >
          <img
            src={src}
            className="sliderimg"
            alt=""
            loading={i < 3 ? 'eager' : 'lazy'}
          />
        </div>
      ))}
    </div>
  )
}
