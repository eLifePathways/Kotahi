/* eslint-disable react/prop-types */
/* eslint-disable jsx-a11y/no-autofocus */

import { ChatWaxEditor } from '../../../../ui/wax'

const EditorMention = ({
  field: { setFieldValue, name, value },
  mentionsList,
  readOnly,
  id,
  onEnterPress,
  placeholder,
  autoFocus,
  hasAttachment,
  networkDisabled,
}) => (
  <div id={id}>
    <ChatWaxEditor
      autoFocus={autoFocus}
      editorType="issues"
      field={{ name, value }}
      form={{ setFieldValue }}
      hasAttachment={hasAttachment}
      mentionUsers={mentionsList}
      networkDisabled={networkDisabled}
      onEnterPress={onEnterPress}
      placeholder={placeholder}
      readonly={readOnly}
    />
  </div>
)

export default EditorMention
