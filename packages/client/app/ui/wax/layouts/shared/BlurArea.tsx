import type { FocusEvent, ReactNode } from 'react'

type BlurAreaProps = {
  children: ReactNode
  className?: string
  'data-testid'?: string
  onBlur?: () => void
}

const BlurArea = ({
  children,
  className,
  'data-testid': testId,
  onBlur,
}: BlurAreaProps): ReactNode => {
  const handleBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (!onBlur) return
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    onBlur()
  }

  return (
    <div className={className} data-testid={testId} onBlur={handleBlur}>
      {children}
    </div>
  )
}

export default BlurArea
