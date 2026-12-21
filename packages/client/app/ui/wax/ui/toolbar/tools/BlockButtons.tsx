import type { ReactNode } from 'react'
import { joinUp, lift } from 'prosemirror-commands'
import { useTranslation } from 'react-i18next'
import {
  ArrowUp,
  BulletList,
  OrderedList,
  Outdent,
  Reference,
} from '../../../../base/Icons'

import CommandButton from '../CommandButton'
import { useWax } from '../../../editor'
import { toggleBlockQuote } from '../../../features/blockQuote'
import { canSetReference, setReference } from '../../../features/citation'
import { toggleBulletList, toggleOrderedList } from '../../../features/lists'

export const BulletListButton = (): ReactNode => {
  const { isNodeActive } = useWax()

  return (
    <CommandButton
      active={isNodeActive('bulletlist')}
      command={toggleBulletList}
      icon={<BulletList />}
      title="Bullet list"
    />
  )
}

export const OrderedListButton = (): ReactNode => {
  const { isNodeActive } = useWax()

  return (
    <CommandButton
      active={isNodeActive('orderedlist')}
      command={toggleOrderedList}
      icon={<OrderedList />}
      title="Numbered list"
    />
  )
}

export const LiftButton = (): ReactNode => (
  <CommandButton
    command={lift}
    icon={<Outdent />}
    title="Lift out of enclosing block"
  />
)

export const JoinUpButton = (): ReactNode => (
  <CommandButton
    command={joinUp}
    icon={<ArrowUp />}
    title="Join with above block"
  />
)

export const BlockQuoteButton = (): ReactNode => {
  const { isNodeActive } = useWax()

  return (
    <CommandButton
      active={isNodeActive('blockquote')}
      command={toggleBlockQuote}
      label="❝"
      title="Block quote"
    />
  )
}

export const ReferenceButton = (): ReactNode => {
  const { isNodeActive } = useWax()
  const { t } = useTranslation()

  return (
    <CommandButton
      active={isNodeActive('reference')}
      command={setReference}
      icon={<Reference />}
      isEnabled={canSetReference}
      title={t('waxEditor.citation.reference')}
    />
  )
}
