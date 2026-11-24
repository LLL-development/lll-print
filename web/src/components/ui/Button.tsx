import type { ButtonHTMLAttributes } from 'react'

const classOf = {
  primary: 'primary',
  outline: 'obtn',
  small: 'sbtn',
  text: 'tbtn',
} as const

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof classOf }) {
  return (
    <button
      type={type}
      className={className === undefined ? classOf[variant] : `${classOf[variant]} ${className}`}
      {...rest}
    />
  )
}
