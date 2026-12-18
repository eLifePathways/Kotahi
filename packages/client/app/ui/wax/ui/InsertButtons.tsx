import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Chat, File, Reference } from '../../base/Icons'

import CommandButton from './CommandButton'
import { useWax } from '../editor'
import {
  canSetReference,
  insertCallout,
  setReference,
} from '../features/citation'
import { insertNote } from '../features/notes'

export const NoteButton = (): ReactNode => (
  <CommandButton
    command={insertNote}
    icon={<File />}
    isEnabled={(state): boolean =>
      !!state.schema.nodes.footnote && insertNote(state)
    }
    title="Insert note"
  />
)

export const CalloutButton = (): ReactNode => {
  const { state } = useWax()
  const { t } = useTranslation()

  return (
    <CommandButton
      command={insertCallout}
      icon={<Chat />}
      isEnabled={(current): boolean =>
        !!current.schema.nodes.callout && insertCallout(current)
      }
      title={t(
        state.selection.empty
          ? 'waxEditor.citation.citation'
          : 'waxEditor.citation.insertCitationAfterSelection',
      )}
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
