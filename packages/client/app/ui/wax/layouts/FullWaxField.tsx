import type { ReactNode } from 'react'

import FullWaxEditor, { type FullWaxEditorProps } from './FullWaxEditor'

type FullWaxFieldProps = FullWaxEditorProps & {
  onChange?: (html: string) => void
}

const noComments = (): [] => []

const FullWaxField = ({
  onChange,
  saveSource,
  ...props
}: FullWaxFieldProps): ReactNode => (
  <FullWaxEditor
    {...props}
    commentsToolPosition="static"
    hideImages
    hideNotes
    math={false}
    saveSource={saveSource || onChange}
    setComments={noComments}
    useComments
  />
)

export default FullWaxField
