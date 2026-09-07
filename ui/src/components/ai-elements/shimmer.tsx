import { cn } from '@/lib/utils'
import type { HTMLAttributes } from 'react'

export function Shimmer({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-block animate-pulse [animation-duration:1.2s]',
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
