import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Popover, type PopoverProps } from 'antd'
import type { TooltipRef } from 'antd/es/tooltip'
import type { Selection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'

import useWax from './useWax'

type Rect = { top: number; left: number; width: number; height: number }

const rangeRect = (view: EditorView, from: number, to: number): Rect => {
  const dom = view.nodeDOM(from)
  const node = view.state.doc.nodeAt(from)

  if (dom instanceof Element && node && node.nodeSize === to - from) {
    const { top, left, width, height } = dom.getBoundingClientRect()
    return { top, left, width, height }
  }

  const start = view.coordsAtPos(from)
  const end = from === to ? start : view.coordsAtPos(to, -1)
  const top = Math.min(start.top, end.top)
  const left = Math.min(start.left, end.left)

  return {
    top,
    left,
    width: Math.max(start.right, end.right) - left,
    height: Math.max(start.bottom, end.bottom) - top,
  }
}

type Placement = NonNullable<PopoverProps['placement']>

const gap = 12

const fits = (
  placement: Placement,
  rect: Rect,
  popup: HTMLElement,
): boolean => {
  const width = popup.offsetWidth + gap
  const height = popup.offsetHeight + gap

  if (placement.startsWith('right'))
    return window.innerWidth - (rect.left + rect.width) >= width
  if (placement.startsWith('left')) return rect.left >= width
  if (placement.startsWith('bottom'))
    return window.innerHeight - (rect.top + rect.height) >= height
  return rect.top >= height
}

const pickPlacement = (
  preference: string,
  rect: Rect | null,
  content: HTMLElement | null,
): Placement => {
  const options = preference.split(',') as Placement[]
  const popup = content?.closest<HTMLElement>('.ant-popover')
  if (!rect || !popup) return options[0]

  return options.find(option => fits(option, rect, popup)) ?? options[0]
}

const elementRect = (element: Element): Rect => {
  const { top, left, width, height } = element.getBoundingClientRect()
  return { top, left, width, height }
}

type OverlayProps = {
  anchorElement?: Element | null
  children: ReactNode
  className?: string
  from?: number
  label: string
  onDismiss?: () => void
  open?: boolean
  placement?: Placement | Placement[]
  to?: number
  view?: EditorView
}

const Overlay = ({
  anchorElement,
  children,
  className,
  from: fromProp,
  label,
  onDismiss,
  open = true,
  placement = 'bottomLeft',
  to: toProp,
  view: viewProp,
}: OverlayProps): ReactNode => {
  const main = useWax()
  const view = viewProp ?? main.view
  const state = viewProp?.state ?? main.state
  const onDismissRef = useRef(onDismiss)

  useLayoutEffect(() => {
    onDismissRef.current = onDismiss
  })

  const anchorRef = useRef<HTMLSpanElement>(null)
  const popoverRef = useRef<TooltipRef>(null)
  const placements = [placement].flat()
  const [current, setCurrent] = useState(placements[0])
  const preference = placements.join()
  const rectRef = useRef<Rect | null>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  const choosePlacement = (): void =>
    setCurrent(pickPlacement(preference, rectRef.current, contentRef.current))

  const from = fromProp ?? state.selection.from
  const to = toProp ?? fromProp ?? state.selection.to

  const [dismissedAt, setDismissedAt] = useState<Selection | null>(null)
  const shown = open && !dismissedAt?.eq(state.selection)

  useEffect(() => {
    if (!view || !shown) return undefined
    const dismiss = (): void => {
      setDismissedAt(view.state.selection)
      onDismissRef.current?.()
    }

    const within = (
      target: EventTarget | null,
    ): 'editor' | 'overlay' | null => {
      if (!(target instanceof globalThis.Node)) return null
      if (view.dom.contains(target)) return 'editor'
      if (contentRef.current?.contains(target)) return 'overlay'
      return null
    }

    const onEditorKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || within(event.target) !== 'editor') return
      event.stopPropagation()
      dismiss()
    }

    const onOverlayKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (within(event.target) !== 'overlay') return
      dismiss()
      view.focus()
    }

    const onPress = (event: PointerEvent): void => {
      if (!within(event.target)) dismiss()
    }

    document.addEventListener('keydown', onEditorKey, true)
    document.addEventListener('keydown', onOverlayKey)
    document.addEventListener('pointerdown', onPress)

    return (): void => {
      document.removeEventListener('keydown', onEditorKey, true)
      document.removeEventListener('keydown', onOverlayKey)
      document.removeEventListener('pointerdown', onPress)
    }
  }, [view, shown])

  useEffect(() => {
    if (!view || shown || !dismissedAt) return undefined
    const reopen = (): void => setDismissedAt(null)
    view.dom.addEventListener('pointerdown', reopen)
    return (): void => view.dom.removeEventListener('pointerdown', reopen)
  }, [view, shown, dismissedAt])

  useLayoutEffect(() => {
    const anchor = anchorRef.current
    if (!view || !anchor || !shown) return undefined

    const place = (): void => {
      const max = view.state.doc.content.size
      const rect = anchorElement
        ? elementRect(anchorElement)
        : rangeRect(view, Math.min(from, max), Math.min(to, max))

      anchor.style.top = `${rect.top}px`
      anchor.style.left = `${rect.left}px`
      anchor.style.width = `${rect.width}px`
      anchor.style.height = `${rect.height}px`

      const landed = anchor.getBoundingClientRect()
      anchor.style.top = `${2 * rect.top - landed.top}px`
      anchor.style.left = `${2 * rect.left - landed.left}px`

      rectRef.current = rect
      setCurrent(pickPlacement(preference, rect, contentRef.current))
      popoverRef.current?.forceAlign()
    }

    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    const resizes = new ResizeObserver(place)
    resizes.observe(document.documentElement)
    resizes.observe(view.dom)

    return (): void => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      resizes.disconnect()
    }
  }, [view, state.doc, from, to, shown, preference, anchorElement])

  if (!view) return null

  return (
    <Popover
      arrow={{ pointAtCenter: true }}
      content={
        <div
          aria-label={label}
          className={className}
          ref={contentRef}
          role="dialog"
        >
          {children}
        </div>
      }
      destroyOnHidden
      onPopupAlign={choosePlacement}
      open={shown}
      placement={current}
      ref={popoverRef}
      trigger={[]}
    >
      <span
        aria-hidden
        ref={anchorRef}
        style={{ pointerEvents: 'none', position: 'fixed' }}
      />
    </Popover>
  )
}

export default Overlay
