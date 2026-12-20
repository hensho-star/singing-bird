import type { ReactNode } from 'react'

export function Modal({ children }: { children: ReactNode }) {
  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="modal__card">{children}</div>
    </div>
  )
}
