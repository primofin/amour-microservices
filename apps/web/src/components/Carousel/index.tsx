import { useEffect, useRef, useState } from 'react'
import { CAROUSEL_IMAGES } from '../../lib/config'
import './carousel.scss'

const INTERVAL_MS = 4000

/** CSS scroll-snap carousel with dots and autoplay; pauses on hover/focus and is static for reduced-motion users. */
export default function Carousel({ images = CAROUSEL_IMAGES }: { images?: string[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const paused = useRef(false)
  const [active, setActive] = useState(0)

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

  const onScroll = () => {
    const el = ref.current
    const slide = el?.firstElementChild as HTMLElement | null
    if (el && slide?.clientWidth) setActive(Math.round(el.scrollLeft / slide.clientWidth))
  }

  const goTo = (i: number) => {
    const slide = ref.current?.firstElementChild as HTMLElement | null
    if (slide) ref.current?.scrollTo({ left: i * slide.clientWidth, behavior: 'smooth' })
  }

  return (
    <div
      className="carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div className="carousel__track" ref={ref} tabIndex={0} onScroll={onScroll}>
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
              loading={i < 2 ? 'eager' : 'lazy'}
            />
          </div>
        ))}
      </div>
      <div className="carousel__dots">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            className="carousel__dot"
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === active}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
    </div>
  )
}
