import type { ComponentProps } from 'react'
import './Button.scss'

type Props = ComponentProps<'button'> & { variant?: 'outline' | 'icon' }

export default function Button({ variant = 'outline', className, type = 'button', ...props }: Props) {
  const control = variant === 'icon'
    ? 'icon-button'
    : 'button'
  const classes = className
    ? `${control} ${className}`
    : control
  return <button {...props} type={type} className={classes} />
}
