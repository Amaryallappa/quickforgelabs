import { motion } from 'framer-motion'
import { ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
  hover?: boolean
  onClick?: () => void
  selected?: boolean
}

export default function GlassCard({ children, className = '', hover = false, onClick, selected = false }: Props) {
  const base = `
    bg-white/[0.03] backdrop-blur-md border rounded-2xl
    ${selected ? 'border-accent-cyan/60 bg-accent-cyan/10 shadow-md' : 'border-white/[0.07]'}
    ${hover ? 'transition-all duration-300 hover:bg-white/[0.06] hover:border-accent-cyan/30 hover:shadow-md cursor-pointer' : ''}
    ${className}
  `

  if (onClick) {
    return (
      <motion.div
        className={base}
        onClick={onClick}
        whileHover={{ scale: 1.02, y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.2 }}
      >
        {children}
      </motion.div>
    )
  }

  return <div className={base}>{children}</div>
}
