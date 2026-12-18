import type { ReactNode } from 'react'
import { Bold, Code, Italic, Strikethrough, Underline } from '../../base/Icons'

import ToolbarButton from './ToolbarButton'
import { useWax } from '../editor'

type MarkButtonProps = {
  mark: string
  title: string
  icon?: ReactNode
  label?: ReactNode
}

export const MarkButton = ({ mark, ...props }: MarkButtonProps): ReactNode => {
  const { commands, can, isMarkActive } = useWax()

  return (
    <ToolbarButton
      active={isMarkActive(mark)}
      disabled={!can.toggleMark(mark)}
      onClick={(): void => {
        commands.toggleMark(mark)
      }}
      {...props}
    />
  )
}

export const StrongButton = (): ReactNode => (
  <MarkButton icon={<Bold />} mark="strong" title="Bold" />
)

export const EmphasisButton = (): ReactNode => (
  <MarkButton icon={<Italic />} mark="em" title="Italic" />
)

export const UnderlineButton = (): ReactNode => (
  <MarkButton icon={<Underline />} mark="underline" title="Underline" />
)

export const StrikethroughButton = (): ReactNode => (
  <MarkButton
    icon={<Strikethrough />}
    mark="strikethrough"
    title="Strikethrough"
  />
)

export const CodeButton = (): ReactNode => (
  <MarkButton icon={<Code />} mark="code" title="Code" />
)

export const SubscriptButton = (): ReactNode => (
  <MarkButton label="x₂" mark="subscript" title="Subscript" />
)

export const SuperscriptButton = (): ReactNode => (
  <MarkButton label="x²" mark="superscript" title="Superscript" />
)

export const SmallCapsButton = (): ReactNode => (
  <MarkButton label="Aᴀ" mark="smallcaps" title="Small caps" />
)
