import { useMemo, useState, type ReactNode } from 'react'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import preview from '../../.storybook/preview'
import {
  WaxProvider,
  WaxSurface,
  type FeatureSet,
} from '../../app/ui/wax/editor'
import characters from '../../app/ui/wax/layouts/shared/characters'
import blockQuote from '../../app/ui/wax/features/blockQuote'
import code from '../../app/ui/wax/features/code'
import emphasis from '../../app/ui/wax/features/emphasis'
import findAndReplace from '../../app/ui/wax/features/findAndReplace'
import headings from '../../app/ui/wax/features/headings'
import images, { type AssetFile } from '../../app/ui/wax/features/images'
import link from '../../app/ui/wax/features/link'
import lists from '../../app/ui/wax/features/lists'
import smallCaps from '../../app/ui/wax/features/smallCaps'
import strikethrough from '../../app/ui/wax/features/strikethrough'
import strong from '../../app/ui/wax/features/strong'
import subscript from '../../app/ui/wax/features/subscript'
import superscript from '../../app/ui/wax/features/superscript'
import tables from '../../app/ui/wax/features/tables'
import title from '../../app/ui/wax/features/title'
import underline from '../../app/ui/wax/features/underline'
import comments from '../../app/ui/wax/features/comments'
import notes from '../../app/ui/wax/features/notes'
import trackChanges from '../../app/ui/wax/features/trackChanges'
import askAi, { type AskAiRequest } from '../../app/ui/wax/features/askAi'
import citation, {
  type Csl,
  type FormatCallouts,
} from '../../app/ui/wax/features/citation'
import {
  CalloutButton,
  ReferenceButton,
  CommentsPanel,
  NoteButton,
  NotesPanel,
  BlockQuoteButton,
  ChangeNavigator,
  BlockTypeSelect,
  BulletListButton,
  CodeButton,
  EmphasisButton,
  FindAndReplace,
  TrackingMode,
  ImageUploadButton,
  InsertTableButton,
  LiftButton,
  LinkButton,
  OrderedListButton,
  RedoButton,
  SmallCapsButton,
  SpecialCharacters,
  StrikethroughButton,
  StrongButton,
  SubscriptButton,
  SuperscriptButton,
  Toolbar,
  ToolbarDivider,
  UnderlineButton,
  UndoButton,
  WordCount,
} from '../../app/ui/wax/ui'

const featureSet: FeatureSet = {
  features: [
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
  ],
}

const pickSampleImage = (): Promise<AssetFile> =>
  Promise.resolve({
    url: 'https://picsum.photos/240/120',
    alt: 'A sample image',
  })

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};
  max-width: 960px;
`

const Surface = styled(WaxSurface)`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  min-height: ${grid(40)};
  outline: none;
  padding: ${grid(2)};
`

type EditorProps = {
  value: string
}

const Editor = ({ value }: EditorProps): ReactNode => (
  <WaxProvider featureSet={featureSet} value={value}>
    <Wrapper>
      <Toolbar>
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
        <SpecialCharacters characters={characters} />
        <FindAndReplace />
      </Toolbar>
      <Surface />
      <WordCount />
    </Wrapper>
  </WaxProvider>
)

const meta = preview.meta({
  component: Editor,
})

/**
 * An editor composed entirely from features and the new UI components. Every
 * toolbar item is a plain component placed in JSX.
 */
export const Base = meta.story({
  args: {
    value:
      '<p>Select some text and try the toolbar. Find and replace, tables, links and images all work here.</p>',
  },
})

const user = { userId: 'storybook', displayName: 'Storybook user' }

const panelFeatureSet = (suggesting: boolean): FeatureSet => ({
  features: [
    strong,
    emphasis,
    title,
    headings,
    trackChanges({
      enabled: suggesting,
      user: { userId: user.userId, username: user.displayName },
    }),
    notes,
    images,
    findAndReplace,
    comments({ showTitle: true }),
  ],
})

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

const PanelsEditor = ({ value }: EditorProps): ReactNode => {
  const [suggesting, setSuggesting] = useState(false)
  const panelFeatures = useMemo(() => panelFeatureSet(suggesting), [suggesting])

  return (
    <WaxProvider featureSet={panelFeatures} value={value}>
      <Wrapper>
        <Toolbar>
          <UndoButton />
          <RedoButton />
          <ToolbarDivider />
          <StrongButton />
          <EmphasisButton />
          <ToolbarDivider />
          <NoteButton />
          <FindAndReplace />
          <TrackingMode onChange={setSuggesting} suggesting={suggesting} />
          <ChangeNavigator />
        </Toolbar>
        <Columns>
          <Surface />
          <Side>
            <CommentsPanel showTitle user={user} />
            <NotesPanel />
          </Side>
        </Columns>
      </Wrapper>
    </WaxProvider>
  )
}

/**
 * The comments and notes panels are plain components placed next to the
 * surface. The change count in the toolbar steps through suggestions. Select
 * text and add a comment, or insert a note. Select the image to edit its
 * alternative text in its overlay. Notes are edited in the notes panel; while a note has focus, the toolbar, suggesting mode and find
 * and replace work on it too.
 */
export const Panels = meta.story({
  args: {
    value:
      '<p>Select some text to comment on it. This sentence has a <span class="insertion" data-id="change-1" data-username="Reviewer" data-date="1700000000000">suggested </span>change. It also has a note<footnote id="note-1">Edit this note: formatting, suggesting mode and find and replace all work here.</footnote>.</p><figure><img src="https://picsum.photos/320/160" alt="A placeholder image"></figure>',
  },
  render: ({ value }) => <PanelsEditor value={value} />,
  parameters: { docs: { source: { type: 'code' } } },
})

const wait = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms)
  })

const sampleCsl: Csl = {
  title: 'Open publishing workflows',
  'container-title': 'Journal of Examples',
  author: [{ given: 'Ada', family: 'Lovelace' }],
  issued: { raw: '2021' },
  formattedCitation:
    '<p>Lovelace, A. (2021). Open publishing workflows. <i>Journal of Examples</i>.</p>',
}

const referenceServices = {
  anyStyle: async (): Promise<string> => {
    await wait(500)
    return JSON.stringify([
      {
        ...sampleCsl,
        formattedCitation:
          '<p>Lovelace A. Open publishing workflows. 2021.</p>',
      },
    ])
  },
  crossRef: async (): Promise<Csl[]> => {
    await wait(800)
    return [sampleCsl]
  },
  citeProc: async (csl: Csl): Promise<{ formattedCitation: string }> => ({
    formattedCitation: `<p>${csl.author?.map(a => a.family).join(', ')} (${
      typeof csl.issued === 'object' ? csl.issued?.raw : csl.issued
    }). ${csl.title}.</p>`,
  }),
}

const formatCallouts: FormatCallouts = async (references, callouts) => ({
  calloutTexts: callouts.map((c, i) => ({
    id: c.citationID,
    text: `[${i + 1}]`,
  })),
  orderedReferenceIds: references.items.map(r => r.id as string),
})

const askAiTransform = async ({
  prompt,
  previousAnswer,
}: AskAiRequest): Promise<string> => {
  await wait(1000)
  const followUp = previousAnswer ? ` (after: ${previousAnswer})` : ''
  return `<p>You asked: ${prompt}${followUp}</p>`
}

const referenceFeatureSet: FeatureSet = {
  features: [
    strong,
    citation({
      formatCallouts,
      formatReference: referenceServices.citeProc,
      parseReference: referenceServices.anyStyle,
      findReference: referenceServices.crossRef,
    }),
    askAi({
      transform: askAiTransform,
      customPrompts: ['Summarise this', 'Make it shorter'],
    }),
  ],
}

const ReferencesEditor = ({ value }: EditorProps): ReactNode => (
  <WaxProvider featureSet={referenceFeatureSet} value={value}>
    <Wrapper>
      <Toolbar>
        <ReferenceButton />
        <CalloutButton />
      </Toolbar>
      <Surface />
    </Wrapper>
  </WaxProvider>
)

/**
 * Put the cursor in a reference to check it or choose a version, and select a
 * callout to choose what it cites. The lookup services here are mocks. Select text and pick "Ask AI" in the bubble
 * under it to try the assistant with a mock response.
 */
export const References = meta.story({
  args: {
    value:
      '<p class="paragraph">Place the cursor here and insert a callout.</p><p class="ref">Lovelace A 2021 Open publishing workflows</p>',
  },
  render: ({ value }) => <ReferencesEditor value={value} />,
  parameters: { docs: { source: { type: 'code' } } },
})
