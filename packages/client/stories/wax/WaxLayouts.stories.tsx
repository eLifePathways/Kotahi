import type { ReactElement } from 'react'
import styled from 'styled-components'
import { grid } from '@coko/client'

import preview from '../../.storybook/preview'
import {
  ChatWaxEditor,
  FullWaxField,
  SimpleWaxEditor,
} from '../../app/ui/wax/layouts'

const meta = preview.meta({
  component: SimpleWaxEditor,
})

const PagePadding = styled.div`
  padding: ${grid(4)};
`

const FixedHeightEditor = styled(SimpleWaxEditor)`
  height: ${grid(40)};
`

const longValue = Array.from(
  { length: 12 },
  (_, i) =>
    `<p>Paragraph ${i + 1}. The editor has a set height, so once the text is longer than the space left by the toolbar and word count, it scrolls inside the bordered surface.</p>`,
).join('')

const tallValue = Array.from(
  { length: 40 },
  (_, i) =>
    `<p>Paragraph ${i + 1}. The editor has no set height, so it grows with its content and the page scrolls. The toolbar stays pinned to the top while the editor is on screen.</p>`,
).join('')

/**
 * `SimpleWaxEditor` is the short rich-text editor used across Kotahi outside
 * manuscripts: form fields, discussions, tasks, email templates and CMS
 * fields. It has inline formatting, links, lists, block quotes and headings,
 * and can offer handlebars variables. `onChange` fires on every change.
 */
export const Simple = meta.story({
  args: {
    value:
      '<p>A short answer with <strong>bold</strong>, <em>italic</em> and a <a href="https://example.com">link</a>.</p><ul><li><p>A list item</p></li></ul>',
    placeholder: 'Type here',
  },
})

/**
 * With `invalid`, the surface gets `aria-invalid` and a red outline, at rest
 * and while focused. Forms set it when the field has a validation error.
 */
export const SimpleInvalid = meta.story({
  args: {
    invalid: true,
    placeholder: 'This field is required',
  },
})

/**
 * When the caller sets a height through `className`, the toolbar and word
 * count keep their size and the surface fills the rest, scrolling its content
 * inside its border. The task description and email template editors work
 * this way.
 */
export const SimpleWithFixedHeight = meta.story({
  args: {
    value: longValue,
  },
  render: args => <FixedHeightEditor {...args} />,
})

/**
 * Without a set height, the editor grows with its content. When it is taller
 * than the screen and the page scrolls, the toolbar stays pinned to the top
 * of the scrolling area, over the text passing underneath, until the end of
 * the editor scrolls past.
 */
export const SimpleWithLongContent = meta.story({
  args: {
    value: tallValue,
  },
  decorators: [
    (Story): ReactElement => (
      <PagePadding>
        <Story />
      </PagePadding>
    ),
  ],
  parameters: { layout: 'fullscreen' },
})

const mentionUsers = [
  { id: '1', username: 'alice' },
  { id: '2', username: 'bob' },
  { id: '3', username: 'carol' },
]

const chatMessage =
  '<p>Thanks <span class="mention-tag" id="2">@bob</span>, the <strong>revised figures</strong> look good.</p>'

/**
 * `ChatWaxEditor` is the chat message input. It focuses on mount, shows the
 * formatting toolbar only when the chevron button is toggled, and sends the
 * message on Enter or with the send button, then clears itself. Typing `@`
 * suggests the users in `mentionUsers`.
 */
export const Chat = meta.story({
  render: (): ReactElement => <ChatWaxEditor mentionUsers={mentionUsers} />,
})

/**
 * Editing an existing message, as in the edit message modal: the editor
 * starts with the message and reports every change through `onChange`.
 */
export const ChatEditing = meta.story({
  render: (): ReactElement => (
    <ChatWaxEditor onChange={(): void => {}} value={chatMessage} />
  ),
})

/**
 * With `readonly`, only the message is shown, without the toolbar, send
 * button or word count. The delete message modal uses it as a preview.
 */
export const ChatReadOnly = meta.story({
  render: (): ReactElement => <ChatWaxEditor readonly value={chatMessage} />,
})

/**
 * `FullWaxField` is the full manuscript editor as a form field, for forms
 * that add the "Full Wax field" element. It has the full schema without math,
 * hides the image and note buttons, and shows the comments column next to
 * the text. Comments added here are not saved.
 */
export const FullField = meta.story({
  render: (): ReactElement => (
    <FullWaxField value="<p>A review answer with <strong>bold</strong>, <em>italic</em>, <u>underlined</u> and superscript<sup>1</sup> text.</p><p>A second paragraph.</p>" />
  ),
  parameters: { layout: 'fullscreen' },
})
