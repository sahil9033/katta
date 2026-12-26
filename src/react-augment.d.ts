// The affectui components target React 19. @types/react 18 does not declare a few of the
// attributes and the mutable ref they use, so widen those here.
import 'react'

declare module 'react' {
  interface StyleHTMLAttributes<T> extends HTMLAttributes<T> {
    href?: string
    precedence?: 'default' | 'low' | 'high' | (string & {})
  }

  interface HTMLAttributes<T> {
    // React 19: hides an element and its subtree from assistive tech and pointer events
    inert?: boolean
    // React 19: the native popover attribute
    popover?: '' | 'auto' | 'manual' | (string & {})
  }
}
