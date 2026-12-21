import { useMemo, useState, type ReactNode } from 'react'
import { redo, undo } from 'prosemirror-history'
import type { Command } from 'prosemirror-state'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import preview from '../../.storybook/preview'
import {
  WaxProvider,
  WaxSurface,
  useWax,
  type FeatureSet,
  type WaxFeature,
} from '../../app/ui/wax/editor'
import blockQuote from '../../app/ui/wax/features/blockQuote'
import citation, {
  type Csl,
  type FormatCallouts,
} from '../../app/ui/wax/features/citation'
import code from '../../app/ui/wax/features/code'
import comments, { type Comment } from '../../app/ui/wax/features/comments'
import emphasis from '../../app/ui/wax/features/emphasis'
import findAndReplace from '../../app/ui/wax/features/findAndReplace'
import headings from '../../app/ui/wax/features/headings'
import images, { type AssetFile } from '../../app/ui/wax/features/images'
import jatsTags from '../../app/ui/wax/features/jatsTags'
import link from '../../app/ui/wax/features/link'
import lists, { toggleBulletList } from '../../app/ui/wax/features/lists'
import notes from '../../app/ui/wax/features/notes'
import smallCaps from '../../app/ui/wax/features/smallCaps'
import strikethrough from '../../app/ui/wax/features/strikethrough'
import strong from '../../app/ui/wax/features/strong'
import subscript from '../../app/ui/wax/features/subscript'
import superscript from '../../app/ui/wax/features/superscript'
import tables from '../../app/ui/wax/features/tables'
import title from '../../app/ui/wax/features/title'
import trackChanges, {
  type TrackingUser,
} from '../../app/ui/wax/features/trackChanges'
import underline from '../../app/ui/wax/features/underline'
import {
  BlockQuoteButton,
  BlockTypeSelect,
  BulletListButton,
  CalloutButton,
  ChangeNavigator,
  CodeButton,
  CommandButton,
  CommentsPanel,
  EmphasisButton,
  FindAndReplace,
  ImageUploadButton,
  InsertTableButton,
  JatsSideMenu,
  JoinUpButton,
  LiftButton,
  LinkButton,
  MoreTools,
  NoteButton,
  NotesPanel,
  OrderedListButton,
  RedoButton,
  ReferenceButton,
  ShowChangesSwitch,
  SmallCapsButton,
  SpecialCharacters,
  StrikethroughButton,
  StrongButton,
  SubscriptButton,
  SuperscriptButton,
  Toolbar,
  ToolbarDivider,
  TrackingMode,
  UnderlineButton,
  UndoButton,
  WordCount,
} from '../../app/ui/wax/ui'

// #region styled
const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};
  max-width: 1080px;
`

const Columns = styled.div`
  display: grid;
  gap: ${grid(2)};
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
`

const Side = styled.aside`
  display: flex;
  flex-direction: column;
  gap: ${grid(3)};
`

const Surface = styled(WaxSurface)`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  min-height: ${grid(30)};
  padding: ${grid(2)};
`

const PlainButton = styled.button`
  background: ${th('colorBackground')};
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  font-size: ${th('fontSizeBaseSmall')};
  padding: ${grid(0.5)} ${grid(1)};

  &[aria-pressed='true'] {
    background: ${th('colorPrimary')};
    color: ${th('colorTextReverse')};
  }

  &:disabled {
    color: ${th('colorTextPlaceholder')};
    cursor: default;
  }
`
// #endregion styled

// #region shared
type EditorProps = {
  featureSet: FeatureSet
  value: string
  toolbar?: ReactNode
  side?: ReactNode
  footer?: ReactNode
}

const Editor = ({
  featureSet,
  value,
  toolbar,
  side,
  footer,
}: EditorProps): ReactNode => (
  <WaxProvider featureSet={featureSet} value={value}>
    <Wrapper>
      {toolbar ? <Toolbar>{toolbar}</Toolbar> : null}
      {side ? (
        <Columns>
          <Surface />
          <Side>{side}</Side>
        </Columns>
      ) : (
        <Surface />
      )}
      {footer}
    </Wrapper>
  </WaxProvider>
)

const only = (...features: WaxFeature[]): FeatureSet => ({ features })

const wait = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms)
  })

const user = { userId: 'storybook', displayName: 'Storybook user' }
const trackingUser: TrackingUser = {
  userId: user.userId,
  username: user.displayName,
}

const pickSampleImage = (): Promise<AssetFile> =>
  Promise.resolve({
    url: 'https://picsum.photos/240/120',
    alt: 'A sample image',
  })

const suggestion = (
  type: 'insertion' | 'deletion',
  id: string,
  text: string,
): string =>
  `<span class="${type}" data-id="${id}" data-username="Reviewer" data-date="1700000000000">${text}</span>`

const sampleCsl: Csl = {
  title: 'Open publishing workflows',
  'container-title': 'Journal of Examples',
  author: [{ given: 'Ada', family: 'Lovelace' }],
  issued: { raw: '2021' },
  formattedCitation:
    '<p>Lovelace, A. (2021). Open publishing workflows. <i>Journal of Examples</i>.</p>',
}

const formatCallouts: FormatCallouts = async (references, callouts) => ({
  calloutTexts: callouts.map((c, i) => ({
    id: c.citationID,
    text: `[${i + 1}]`,
  })),
  orderedReferenceIds: references.items.map(r => r.id as string),
})

const citationFeature = citation({
  formatCallouts,
  formatReference: async csl => ({
    formattedCitation: `<p>${csl.author?.map(a => a.family).join(', ')} (${
      typeof csl.issued === 'object' ? csl.issued?.raw : csl.issued
    }). ${csl.title}.</p>`,
  }),
  parseReference: async () => {
    await wait(500)
    return JSON.stringify([
      {
        ...sampleCsl,
        formattedCitation:
          '<p>Lovelace A. Open publishing workflows. 2021.</p>',
      },
    ])
  },
  findReference: async () => {
    await wait(800)
    return [sampleCsl]
  },
})
// #endregion shared

// #region feature sets
const toolbarSet = only(
  strong,
  emphasis,
  underline,
  strikethrough,
  code,
  subscript,
  superscript,
  smallCaps,
  title,
  headings,
  blockQuote,
  lists,
  link,
  tables,
  images,
  findAndReplace,
)

const marksSet = only(
  strong,
  emphasis,
  underline,
  strikethrough,
  code,
  subscript,
  superscript,
  smallCaps,
  link,
)

const customToolbarSet = only(strong, emphasis, headings, lists)
const blocksSet = only(title, headings, blockQuote, lists)
const historySet = only(strong)
const plainSet = only()
const imagesSet = only(images)
const tablesSet = only(tables)
const findAndReplaceSet = only(strong, findAndReplace)
const citationSet = only(citationFeature)
const jatsSet = only(title, headings, jatsTags, citationFeature)

const sampleComment: Comment = {
  id: 'comment-1',
  from: 1,
  to: 15,
  data: {
    type: 'comment',
    pmFrom: 1,
    pmTo: 15,
    conversation: [
      {
        ...user,
        content: 'Could this be clearer?',
        timestamp: 1700000000000,
      },
    ],
    title: 'Wording',
    group: 'main',
    viewId: 'main',
  },
}

const commentsSet = only(
  strong,
  comments({ showTitle: true, initialComments: [sampleComment] }),
)
// #endregion feature sets

// #region demos
const insertDate: Command = (state, dispatch) => {
  dispatch?.(state.tr.insertText(new Date(2026, 0, 1).toDateString()))
  return true
}

const wrapInBrackets: Command = (state, dispatch) => {
  const { from, to, empty } = state.selection
  if (empty) return false
  dispatch?.(state.tr.insertText(']', to).insertText('[', from))
  return true
}

type CustomMarkButtonProps = { mark: string; children: ReactNode }

const CustomMarkButton = ({
  mark,
  children,
}: CustomMarkButtonProps): ReactNode => {
  const { commands, can, isMarkActive } = useWax()

  return (
    <PlainButton
      aria-pressed={isMarkActive(mark)}
      disabled={!can.toggleMark(mark)}
      onClick={(): void => {
        commands.toggleMark(mark)
      }}
      onMouseDown={(event): void => event.preventDefault()}
      type="button"
    >
      {children}
    </PlainButton>
  )
}

const customBlockTypes = [
  { value: 'paragraph', label: 'Paragraph', attrs: { class: 'paragraph' } },
  { value: 'heading2', label: 'Heading 2' },
  { value: 'heading3', label: 'Heading 3' },
]

const CustomBlockSelect = (): ReactNode => {
  const { commands, isNodeActive } = useWax()
  const current = customBlockTypes.find(type => isNodeActive(type.value))

  return (
    <select
      aria-label="Block type"
      onChange={(event): void => {
        const type = customBlockTypes.find(t => t.value === event.target.value)
        if (type) commands.setBlockType(type.value, type.attrs)
      }}
      value={current?.value ?? ''}
    >
      {current ? null : <option value="">—</option>}
      {customBlockTypes.map(type => (
        <option key={type.value} value={type.value}>
          {type.label}
        </option>
      ))}
    </select>
  )
}

type CustomCommandButtonProps = {
  command: Command
  main?: boolean
  children: ReactNode
}

const CustomCommandButton = ({
  command,
  main = false,
  children,
}: CustomCommandButtonProps): ReactNode => {
  const wax = useWax()
  const { view, state } = main ? wax : wax.active

  return (
    <PlainButton
      disabled={!view || !command(state)}
      onClick={(): void => {
        if (!view) return
        command(view.state, view.dispatch, view)
        view.focus()
      }}
      onMouseDown={(event): void => event.preventDefault()}
      type="button"
    >
      {children}
    </PlainButton>
  )
}

const TrackChangesEditor = ({ value }: { value: string }): ReactNode => {
  const [suggesting, setSuggesting] = useState(true)

  const featureSet = useMemo(
    () => only(trackChanges({ enabled: suggesting, user: trackingUser })),
    [suggesting],
  )

  return (
    <Editor
      featureSet={featureSet}
      toolbar={
        <>
          <TrackingMode onChange={setSuggesting} suggesting={suggesting} />
          <ShowChangesSwitch />
          <ToolbarDivider />
          <ChangeNavigator />
        </>
      }
      value={value}
    />
  )
}

const NotesEditor = ({ value }: { value: string }): ReactNode => {
  const [suggesting, setSuggesting] = useState(false)

  const featureSet = useMemo(
    () =>
      only(
        strong,
        emphasis,
        notes,
        findAndReplace,
        trackChanges({ enabled: suggesting, user: trackingUser }),
      ),
    [suggesting],
  )

  return (
    <Editor
      featureSet={featureSet}
      side={<NotesPanel />}
      toolbar={
        <>
          <UndoButton />
          <RedoButton />
          <ToolbarDivider />
          <StrongButton />
          <EmphasisButton />
          <ToolbarDivider />
          <NoteButton />
          <FindAndReplace />
          <TrackingMode onChange={setSuggesting} suggesting={suggesting} />
        </>
      }
      value={value}
    />
  )
}
// #endregion demos

const meta = preview.meta({
  component: Editor,
})

/**
 * Wax UI components are plain React components that read from and act on the
 * editor through `useWax`. Place them anywhere inside a `WaxProvider`. Here
 * they make up a full toolbar: `Toolbar` lays its children out in a row and
 * `ToolbarDivider` separates groups. Buttons act on the editor the user is
 * working in, which is the main editor or a note editor (see Notes).
 */
export const Overview = meta.story({
  args: {
    featureSet: toolbarSet,
    value:
      '<p>Select some text and try the toolbar. Every item in it is a component from the Wax UI.</p>',
    toolbar: (
      <>
        <UndoButton />
        <RedoButton />
        <ToolbarDivider />
        <BlockTypeSelect />
        <ToolbarDivider />
        <StrongButton />
        <EmphasisButton />
        <UnderlineButton />
        <StrikethroughButton />
        <CodeButton />
        <SubscriptButton />
        <SuperscriptButton />
        <SmallCapsButton />
        <ToolbarDivider />
        <BulletListButton />
        <OrderedListButton />
        <LiftButton />
        <BlockQuoteButton />
        <ToolbarDivider />
        <LinkButton />
        <ImageUploadButton pickFromAssets={pickSampleImage} />
        <InsertTableButton />
        <SpecialCharacters />
        <FindAndReplace />
      </>
    ),
    footer: <WordCount />,
  },
})

/**
 * `Toolbar` and `ToolbarDivider` take any children, not only the ready-made
 * buttons. Every control here is written in the story: the mark buttons and
 * the block type select use the commands, checks and active states from
 * `useWax`. The undo and list buttons run ProseMirror commands on the
 * `active` view and state from `useWax`, which is the editor the user is
 * working in. Undo and redo use the main `view` and `state` instead, as the
 * history lives in the main editor.
 */
export const CustomToolbar = meta.story({
  name: 'Toolbar',
  args: {
    featureSet: customToolbarSet,
    value:
      '<h2>A heading</h2><p>Select some text and use the toolbar. None of its controls are ready-made Wax buttons.</p>',
    toolbar: (
      <>
        <CustomCommandButton command={undo} main>
          Undo
        </CustomCommandButton>
        <CustomCommandButton command={redo} main>
          Redo
        </CustomCommandButton>
        <ToolbarDivider />
        <CustomBlockSelect />
        <ToolbarDivider />
        <CustomMarkButton mark="strong">Bold</CustomMarkButton>
        <CustomMarkButton mark="em">Italic</CustomMarkButton>
        <ToolbarDivider />
        <CustomCommandButton command={toggleBulletList}>
          Bullet list
        </CustomCommandButton>
      </>
    ),
  },
})

/**
 * A button for each mark: `StrongButton`, `EmphasisButton`,
 * `UnderlineButton`, `StrikethroughButton`, `CodeButton`, `SubscriptButton`,
 * `SuperscriptButton` and `SmallCapsButton`. Each is pressed while its mark is
 * active and disabled where the mark can't be applied.
 *
 * `LinkButton` can't simply toggle its mark, since a link needs an address.
 * It opens the link feature's overlay instead, to add a link to the selected
 * text or edit the link under the cursor, and is pressed while the cursor is
 * in a link.
 */
export const MarkButtons = meta.story({
  args: {
    featureSet: marksSet,
    value:
      '<p>Select text and toggle marks: <strong>bold</strong>, <em>italic</em>, <u>underlined</u>, <code>code</code>, H<sub>2</sub>O, E = mc<sup>2</sup> and <a href="https://example.com">a link</a>.</p>',
    toolbar: (
      <>
        <StrongButton />
        <EmphasisButton />
        <UnderlineButton />
        <StrikethroughButton />
        <CodeButton />
        <SubscriptButton />
        <SuperscriptButton />
        <SmallCapsButton />
        <LinkButton />
      </>
    ),
  },
})

/**
 * `BulletListButton` and `OrderedListButton` toggle lists, `LiftButton` lifts
 * the block out of its list item or quote, `JoinUpButton` joins it with the
 * block above, and `BlockQuoteButton` toggles a quote around it.
 */
export const BlockButtons = meta.story({
  args: {
    featureSet: blocksSet,
    value:
      '<p>A paragraph.</p><ul><li><p>A list item</p></li><li><p>Another one</p></li></ul><blockquote><p>A quote.</p></blockquote>',
    toolbar: (
      <>
        <BulletListButton />
        <OrderedListButton />
        <LiftButton />
        <JoinUpButton />
        <BlockQuoteButton />
      </>
    ),
  },
})

/**
 * `BlockTypeSelect` switches the current block between paragraph, title and
 * headings 2 to 6, showing only the types in the schema. Title is disabled
 * once the document has one.
 */
export const BlockTypeSelectStory = meta.story({
  name: 'Block Type Select',
  args: {
    featureSet: blocksSet,
    value:
      '<h1>A title</h1><h2>A heading</h2><p>A paragraph. Put the cursor in a block and pick a type.</p>',
    toolbar: <BlockTypeSelect />,
  },
})

/**
 * `UndoButton` and `RedoButton`. They always act on the main editor, which
 * holds the history for the notes as well.
 */
export const History = meta.story({
  args: {
    featureSet: historySet,
    value: '<p>Type or make some text bold, then undo and redo.</p>',
    toolbar: (
      <>
        <UndoButton />
        <RedoButton />
        <ToolbarDivider />
        <StrongButton />
      </>
    ),
  },
})

/**
 * For commands without a ready-made button. `CommandButton` turns a
 * ProseMirror command into a toolbar button that is disabled while the
 * command can't run. The first button here inserts a date. The second is a
 * plain button written in the story: it runs its command on the active editor
 * from `useWax`, wraps the selection in brackets and needs a selection.
 */
export const CustomCommands = meta.story({
  args: {
    featureSet: plainSet,
    value: '<p>Place the cursor or select some text.</p>',
    toolbar: (
      <>
        <CommandButton
          command={insertDate}
          label="Insert date"
          title="Insert date"
        />
        <CustomCommandButton command={wrapInBrackets}>
          Wrap in brackets
        </CustomCommandButton>
      </>
    ),
  },
})

/**
 * `ImageUploadButton` takes a `pickFromAssets` function that returns one or
 * more images, eg. from a file manager. This one returns a sample image.
 *
 * In the app, clicking the button opens the asset manager, where you pick or
 * upload the images to insert.
 */
export const ImageUpload = meta.story({
  args: {
    featureSet: imagesSet,
    value: '<p>Place the cursor and insert an image.</p>',
    toolbar: <ImageUploadButton pickFromAssets={pickSampleImage} />,
  },
})

/**
 * `InsertTableButton` opens a grid for picking the table size. Hover over the
 * grid and click, or use the arrow keys and Enter, to insert a table of that
 * size at the cursor. The grid grows as you reach its edge, up to 20 × 20.
 */
export const InsertTable = meta.story({
  args: {
    featureSet: tablesSet,
    value: '<p>Place the cursor and insert a table.</p>',
    toolbar: <InsertTableButton />,
  },
})

/**
 * `SpecialCharacters` offers a fixed list of characters, grouped and
 * searchable by name. Picking one inserts it at the cursor.
 */
export const SpecialCharacterPicker = meta.story({
  name: 'Special Characters',
  args: {
    featureSet: plainSet,
    value: '<p>Place the cursor and insert a character.</p>',
    toolbar: <SpecialCharacters />,
  },
})

/**
 * `FindAndReplace` highlights matches while it's open, steps through them,
 * and replaces the current match or all of them. Matches inside notes are
 * found too (see Notes).
 */
export const FindAndReplaceStory = meta.story({
  name: 'Find And Replace',
  args: {
    featureSet: findAndReplaceSet,
    value:
      '<p>The cat sat on the mat. <strong>The cat</strong> was happy. Cats are cats.</p>',
    toolbar: <FindAndReplace />,
  },
})

/**
 * Controls for track changes. `TrackingMode` switches between editing and
 * suggesting; it is controlled, so the caller passes `enabled` on to the
 * feature. `ShowChangesSwitch` hides and shows suggestions.
 * `ChangeNavigator` counts the changes and steps through them.
 * Selecting text that contains changes offers to accept or reject them.
 */
export const TrackChanges = meta.story({
  render: () => (
    <TrackChangesEditor
      value={`<p>This sentence has a ${suggestion('insertion', 'change-1', 'suggested ')}change. This one has ${suggestion('deletion', 'change-2', 'a deleted and ')}an inserted ${suggestion('insertion', 'change-3', 'word')}. Select text and accept or reject the changes in it.</p>`}
    />
  ),
})

/**
 * `CommentsPanel` lists the comments, in document order. Click one to go to
 * its text; the active comment gets a reply form. Add a comment by selecting
 * text and picking "Comment" in the bubble under the selection. With
 * `showTitle`, new comments get a title.
 */
export const Comments = meta.story({
  args: {
    featureSet: commentsSet,
    value:
      '<p>Some text with a comment on it. Select other text to add another.</p>',
    side: <CommentsPanel showTitle user={user} />,
  },
})

/**
 * `NoteButton` inserts a note at the cursor and `NotesPanel` lists the notes,
 * each with its own editor. While a note has focus, the toolbar acts on it:
 * marks, suggesting mode and find and replace all work inside notes. Undo
 * and redo share the main editor's history.
 */
export const Notes = meta.story({
  render: () => (
    <NotesEditor value='<p>This sentence has a note<footnote id="note-1">Edit this note: formatting, suggesting mode and find and replace all work here.</footnote>. Place the cursor and insert another.</p>' />
  ),
})

/**
 * `ReferenceButton` turns the current paragraph into a reference, which is
 * then checked against the (mock) lookup services. `CalloutButton` inserts a
 * callout at the cursor, or after the selection. Select a callout to choose
 * what it cites.
 */
export const Citations = meta.story({
  args: {
    featureSet: citationSet,
    value:
      '<p class="paragraph">Place the cursor here and insert a callout.</p><p class="ref">Lovelace A 2021 Open publishing workflows</p><p class="paragraph">Lovelace A. Notes on the analytical engine. 1843.</p>',
    toolbar: (
      <>
        <ReferenceButton />
        <CalloutButton />
      </>
    ),
  },
})

/**
 * `JatsSideMenu` holds the JATS tools in two tabs: front matter (title,
 * abstract, funding, keywords) and back matter (appendices,
 * acknowledgements, glossary, references and callouts). Each tool is
 * pressed while it applies at the cursor.
 */
export const JatsTools = meta.story({
  name: 'JATS Side Menu',
  args: {
    featureSet: jatsSet,
    value:
      '<p class="paragraph">Place the cursor in a paragraph and apply a tool from the menu.</p><p class="paragraph">Another paragraph.</p>',
    side: <JatsSideMenu />,
  },
})

/**
 * `MoreTools` puts tools that don't fit in the toolbar behind a "more"
 * button. Its children are shown in a popover and work as they would in the
 * toolbar.
 */
export const More = meta.story({
  name: 'More Tools',
  args: {
    featureSet: marksSet,
    value: '<p>Select text and open the extra tools.</p>',
    toolbar: (
      <>
        <StrongButton />
        <EmphasisButton />
        <MoreTools>
          <UnderlineButton />
          <StrikethroughButton />
          <CodeButton />
          <SubscriptButton />
          <SuperscriptButton />
          <SmallCapsButton />
        </MoreTools>
      </>
    ),
  },
})

/**
 * `WordCount` shows the number of words and characters in the document,
 * updated as you type.
 */
export const Words = meta.story({
  name: 'Word Count',
  args: {
    featureSet: plainSet,
    value: '<p>Type here and watch the count below.</p>',
    footer: <WordCount />,
  },
})
