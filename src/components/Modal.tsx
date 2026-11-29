import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { motion } from 'framer-motion'

export default function Modal({ title, eyebrow, children, onClose, className = '', initialFocus }: { title: string; eyebrow?: string; children: ReactNode; onClose: () => void; className?: string; initialFocus?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current!; const previous = document.activeElement as HTMLElement; dialog.showModal(); if (initialFocus) dialog.querySelector<HTMLElement>(initialFocus)?.focus(); const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { dialog.close(); document.body.style.overflow = overflow; previous?.focus() } }, [initialFocus])
  return <dialog ref={ref} className={`modal ${className}`} aria-labelledby="modal-title" onCancel={onClose} onClick={e => { if (e.target === ref.current) onClose() }}><motion.div className="modal-content" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}><div className="modal-head"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2 id="modal-title">{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={22} /></button></div>{children}</motion.div></dialog>
}
