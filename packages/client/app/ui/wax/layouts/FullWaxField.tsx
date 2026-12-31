import type { ReactNode } from 'react'

import ManuscriptWaxEditor, {
  type ManuscriptWaxEditorProps,
} from './ManuscriptWaxEditor'

type FullWaxFieldProps = ManuscriptWaxEditorProps & {
  onChange?: (html: string) => void
}

const noComments = (): [] => []

const FullWaxField = ({
  onChange,
  saveSource,
  ...props
}: FullWaxFieldProps): ReactNode => (
  <ManuscriptWaxEditor
    {...props}
    hideImages
    hideNotes
    interfaceFont
    math={false}
    saveSource={saveSource || onChange}
    setComments={noComments}
    useComments
  />
)

export default FullWaxField
