/* eslint-disable react/prop-types */

import { ChatWaxEditor } from '../../../../ui/wax'

const EditorMention = ({ mentionsList, readOnly, id, onEnterPress }) => (
  <div id={id}>
    <ChatWaxEditor
      mentionUsers={mentionsList}
      onEnterPress={onEnterPress}
      readonly={readOnly}
    />
  </div>
)

export default EditorMention
