import { useEffect, useState, type AnchorHTMLAttributes } from 'react'

// A tiny hash router (#/studio, #/profile ...). It needs no extra dependency and
// works on any static host without server rewrite rules.

export type Route = { path: string; params: URLSearchParams }

function parse(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, query = ''] = raw.split('?')
  const clean = '/' + pathPart.replace(/^\/+/, '').replace(/\/+$/, '')
  return { path: clean === '/' ? '/' : clean, params: new URLSearchParams(query) }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const onChange = () => setRoute(parse())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function navigate(to: string) {
  window.location.hash = to
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string }

export function Link({ to, ...rest }: LinkProps) {
  return <a href={`#${to}`} {...rest} />
}

// Only allow in-app paths when redirecting after login (blocks open redirects).
export function safeNext(value: string | null): string {
  return value && /^\/[a-z0-9/_-]*$/i.test(value) ? value : '/profile'
}
