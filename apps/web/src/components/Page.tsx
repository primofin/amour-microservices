import type { ReactNode } from 'react'
import Header from './Header'
import Footer from './Footer'

interface PageProps {
  title: string
  className?: string
  footer?: boolean
  children: ReactNode
}

/** Shared page chrome. React 19 hoists <title> into <head>, so no react-helmet. */
export default function Page({ title, className, footer = true, children }: PageProps) {
  return (
    <div className={className}>
      <title>{title}</title>
      <Header />
      {children}
      {footer && <Footer />}
    </div>
  )
}
