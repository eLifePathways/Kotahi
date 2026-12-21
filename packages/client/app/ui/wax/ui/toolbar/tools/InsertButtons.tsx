import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'
import { th } from '@coko/client'
import { File } from '../../../../base/Icons'

import CommandButton from '../CommandButton'
import { useWax } from '../../../editor'
import { insertCallout } from '../../../features/citation'
import { insertNote } from '../../../features/notes'

const CitationIcon = styled.span`
  font-size: ${th('fontSizeBaseSmall')};
  line-height: 1;
`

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
      icon={<CitationIcon aria-hidden>[1]</CitationIcon>}
      isEnabled={(current): boolean =>
        !!current.schema.nodes.callout && insertCallout(current)
      }
      title={t(
        state.selection.empty
          ? 'waxEditor.citation.insertCitationCallout'
          : 'waxEditor.citation.insertCitationAfterSelection',
      )}
    />
  )
}
