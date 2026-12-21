import type { ReactNode } from 'react'
import {
  Bold,
  Code,
  Italic,
  Link,
  Strikethrough,
  Underline,
} from '../../../../base/Icons'

import CommandButton from '../CommandButton'
import { toggleMark, useWax } from '../../../editor'
import { getActiveLink, openLinkEditor } from '../../../features/link'

type MarkButtonProps = {
  mark: string
  title: string
  icon?: ReactNode
  label?: ReactNode
}

const MarkButton = ({ mark, ...props }: MarkButtonProps): ReactNode => {
  const { isMarkActive } = useWax()

  return (
    <CommandButton
      active={isMarkActive(mark)}
      command={toggleMark(mark)}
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

export const LinkButton = (): ReactNode => {
  const {
    active: { state },
  } = useWax()

  return (
    <CommandButton
      active={Boolean(getActiveLink(state))}
      command={openLinkEditor}
      icon={<Link />}
      title="Link"
    />
  )
}
