import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Radio } from 'antd'
import styled from 'styled-components'
import { Faker, en } from '@faker-js/faker'
import { grid, th } from '@coko/client'
import { DOMSerializer, type Node } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
} from 'y-protocols/awareness'
import { applyUpdate, Doc } from 'yjs'

import preview from '../../.storybook/preview'
import {
  WaxProvider,
  WaxSurface,
  useWax,
  type FeatureSet,
  type WaxFeature,
} from '../../app/ui/wax/editor'
import askAi, {
  closeAskAi,
  getAskAiRange,
  insertAiResult,
  openAskAi,
} from '../../app/ui/wax/features/askAi'
import blockQuote from '../../app/ui/wax/features/blockQuote'
import citation, {
  canSetReference,
  insertCallout,
  renumberCallouts,
  setReference,
  type CalloutItem,
  type Csl,
  type FormatCallouts,
} from '../../app/ui/wax/features/citation'
import code from '../../app/ui/wax/features/code'
import comments, {
  getComments,
  type Comment,
  replyToComment,
  resolveComment,
} from '../../app/ui/wax/features/comments'
import emphasis from '../../app/ui/wax/features/emphasis'
import submitOnEnter from '../../app/ui/wax/features/submitOnEnter'
import findAndReplace, {
  getMatches,
  isCurrentMatch,
  replaceAll,
  replaceMatch,
  selectMatch,
  setSearch,
} from '../../app/ui/wax/features/findAndReplace'
import handlebars, {
  variableText,
  type HandlebarsVariable,
} from '../../app/ui/wax/features/handlebars'
import headings from '../../app/ui/wax/features/headings'
import images, { insertAssetImages } from '../../app/ui/wax/features/images'
import jatsTags, { jatsCommands } from '../../app/ui/wax/features/jatsTags'
import link, {
  getActiveLink,
  removeLink,
  setLink,
} from '../../app/ui/wax/features/link'
import lists, {
  indentListItem,
  outdentListItem,
  toggleBulletList,
  toggleOrderedList,
} from '../../app/ui/wax/features/lists'
import math from '../../app/ui/wax/features/math'
import mention, { type MentionUser } from '../../app/ui/wax/features/mention'
import notes, { findNotes, insertNote } from '../../app/ui/wax/features/notes'
import smallCaps from '../../app/ui/wax/features/smallCaps'
import strikethrough from '../../app/ui/wax/features/strikethrough'
import strong from '../../app/ui/wax/features/strong'
import subscript from '../../app/ui/wax/features/subscript'
import superscript from '../../app/ui/wax/features/superscript'
import tables, {
  canInsertTable,
  insertTable,
} from '../../app/ui/wax/features/tables'
import title, { canSetTitle } from '../../app/ui/wax/features/title'
import trackChanges, {
  changesHidden,
  setChangesVisible,
} from '../../app/ui/wax/features/trackChanges'
import underline from '../../app/ui/wax/features/underline'
import yjs from '../../app/ui/wax/features/yjs'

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

const Bar = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${grid(1)};
`

const Row = styled(Bar)`
  width: 100%;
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
  padding: ${grid(1)} ${grid(2)};

  &[aria-pressed='true'] {
    background: ${th('colorBackgroundHue')};
    font-weight: bold;
  }

  &:disabled {
    color: ${th('colorTextPlaceholder')};
    cursor: default;
  }
`

const PlainInput = styled.input`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  padding: ${grid(1)};
`

const InfoSection = styled.div`
  background-color: lightyellow;
  border: 2px solid black;
  border-radius: 3px;
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  padding: 16px;
`

const InfoHeader = styled.div`
  border-bottom: 1px solid black;
  font-weight: bold;
  margin-bottom: 6px;
`

const Output = styled.pre`
  background: ${th('colorBackgroundHue')};
  border-radius: ${th('borderRadius')};
  font-size: ${th('fontSizeBaseSmall')};
  margin: 0;
  overflow-wrap: anywhere;
  padding: ${grid(2)};
  white-space: pre-wrap;
`

const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  list-style: none;
  margin: 0;
  padding: 0;
`
// #endregion styled

// #region shared
const toHtml = (doc: Node): string => {
  const container = document.createElement('div')

  container.appendChild(
    DOMSerializer.fromSchema(doc.type.schema).serializeFragment(doc.content),
  )

  return container.innerHTML
}

const DocumentHtml = (): ReactNode => {
  const { doc } = useWax().state

  return (
    <InfoSection>
      <InfoHeader>For story display purposes only:</InfoHeader>
      <Output>{toHtml(doc)}</Output>
    </InfoSection>
  )
}

type EngineCommands = ReturnType<typeof useWax>['commands']

type EngineAction = {
  [K in keyof EngineCommands]: [K, ...Parameters<EngineCommands[K]>]
}[keyof EngineCommands]

type Runner = (...args: unknown[]) => boolean

type ActionProps = {
  command?: Command
  action?: EngineAction
  node?: string
  mark?: string
  isActive?: (state: EditorState) => boolean
  isEnabled?: (state: EditorState) => boolean
  children: ReactNode
}

const Action = ({
  command,
  action,
  node,
  mark,
  isActive,
  isEnabled,
  children,
}: ActionProps): ReactNode => {
  const { view, state, commands, can, isMarkActive, isNodeActive } = useWax()

  const activeFor = (): boolean | undefined => {
    if (node) return isNodeActive(node)
    if (mark) return isMarkActive(mark)
    return isActive?.(state)
  }

  const canRun = (): boolean => {
    if (action) {
      const [name, ...args] = action
      return (can[name] as Runner)(...args)
    }

    return !!command && command(state)
  }

  const active = activeFor()
  const enabled = !!view && (isEnabled ? isEnabled(state) : true) && canRun()

  const run = (): void => {
    if (!view) return

    if (action) {
      const [name, ...args] = action
      ;(commands[name] as Runner)(...args)
      return
    }

    command?.(view.state, view.dispatch)
    view.focus()
  }

  return (
    <PlainButton
      aria-pressed={active}
      disabled={!enabled}
      onClick={run}
      onMouseDown={(e): void => e.preventDefault()}
      type="button"
    >
      {children}
    </PlainButton>
  )
}

type DemoProps = {
  featureSet: FeatureSet
  value?: string
  toolbar?: ReactNode
  side?: ReactNode
  showHtml?: boolean
}

const Demo = ({
  featureSet,
  value,
  toolbar,
  side,
  showHtml = true,
}: DemoProps): ReactNode => (
  <WaxProvider featureSet={featureSet} value={value}>
    <Wrapper>
      {toolbar ? <Bar>{toolbar}</Bar> : null}
      {side ? (
        <Columns>
          <Surface />
          <Side>{side}</Side>
        </Columns>
      ) : (
        <Surface />
      )}
      {showHtml ? <DocumentHtml /> : null}
    </Wrapper>
  </WaxProvider>
)

const only = (...features: WaxFeature[]): FeatureSet => ({ features })

const user = { userId: 'storybook', displayName: 'Storybook user' }

const lorem = new Faker({ locale: [en] })
lorem.seed(1)

const commentTexts = [lorem.lorem.paragraph(), lorem.lorem.paragraph()]
const commentParagraphs = commentTexts.map(text => `<p>${text}</p>`).join('')
const commentedWords = commentTexts[0].split(' ').slice(0, 3).join(' ')

const initialComment: Comment = {
  id: 'comment-1',
  from: 1,
  to: 1 + commentedWords.length,
  data: {
    type: 'comment',
    pmFrom: 1,
    pmTo: 1 + commentedWords.length,
    conversation: [
      {
        ...user,
        content: lorem.lorem.sentence(),
        timestamp: 1700000000000,
      },
    ],
    title: '',
    group: 'main',
    viewId: 'main',
  },
}

// #region tracked samples
const reviewer = { user: 'reviewer', username: 'Reviewer', date: 1700000000000 }
let sampleId = 0

const nextId = (): string => {
  sampleId += 1
  return `change-${sampleId}`
}

const escapeAttr = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')

/** Attributes for a block-level tracked change on any trackable block. */
const tracked = (
  type: 'insertion' | 'deletion' | 'block_change',
  before?: string,
): string => {
  const entry = {
    type,
    ...reviewer,
    ...(before ? { before: { type: before, attrs: {} } } : {}),
  }
  return ` data-id="${nextId()}" data-track="${escapeAttr(JSON.stringify([entry]))}"`
}

/** An inline insertion or deletion. */
const inlineChange = (type: 'insertion' | 'deletion', text: string): string =>
  `<span class="${type}" data-id="${nextId()}" data-user="${reviewer.user}" data-username="${reviewer.username}" data-date="${reviewer.date}">${text}</span>`

const p = (text: string, track = ''): string =>
  `<p class="paragraph"${track}>${text}</p>`

/** A formatting change from the marks in before to the marks in after. */
const formatChange = (
  before: string[],
  after: string[],
  html: string,
): string =>
  `<span class="format-change" data-id="${nextId()}" data-user="${reviewer.user}" data-username="${reviewer.username}" data-date="${reviewer.date}" data-before="${escapeAttr(JSON.stringify(before))}" data-after="${escapeAttr(JSON.stringify(after))}">${html}</span>`

const table = (rows: string[][], track = ''): string =>
  `<table${track}><tbody>${rows
    .map(
      (cells, index) =>
        `<tr>${cells
          .map(cell => {
            const tag = index === 0 ? 'th' : 'td'
            return `<${tag}>${p(cell)}</${tag}>`
          })
          .join('')}</tr>`,
    )
    .join('')}</tbody></table>`

const allChanged = (
  type: 'insertion' | 'deletion',
  rows: string[][],
): string[][] => rows.map(cells => cells.map(cell => inlineChange(type, cell)))

const trackChangesSample = [
  `<h1${tracked('insertion')}>${inlineChange('insertion', 'An inserted title')}</h1>`,
  p(
    `Inline changes: this sentence has ${inlineChange('insertion', 'inserted ')}and ${inlineChange('deletion', 'deleted ')}text. Type, delete or make text bold while suggesting.`,
  ),
  p(inlineChange('insertion', 'An inserted paragraph.'), tracked('insertion')),
  p(inlineChange('deletion', 'A deleted paragraph.'), tracked('deletion')),
  `<h2${tracked('block_change', 'paragraph')}>A paragraph changed into a heading 2</h2>`,
  ...([2, 3, 4, 5, 6] as const).flatMap(level => [
    `<h${level}${tracked('insertion')}>${inlineChange('insertion', `An inserted heading ${level}`)}</h${level}>`,
    `<h${level}${tracked('deletion')}>${inlineChange('deletion', `A deleted heading ${level}`)}</h${level}>`,
  ]),
  `<ul${tracked('insertion')}><li${tracked('insertion')}>${p(inlineChange('insertion', 'An inserted bullet list'))}</li></ul>`,
  `<ul${tracked('deletion')}><li${tracked('deletion')}>${p(inlineChange('deletion', 'A deleted bullet list'))}</li></ul>`,
  `<ol${tracked('insertion')}><li${tracked('insertion')}>${p(inlineChange('insertion', 'An inserted numbered list'))}</li></ol>`,
  `<ol${tracked('deletion')}><li${tracked('deletion')}>${p(inlineChange('deletion', 'A deleted numbered list'))}</li></ol>`,
  `<ul><li>${p('An existing item')}</li><li${tracked('insertion')}>${p(inlineChange('insertion', 'An inserted item'))}</li><li${tracked('deletion')}>${p(inlineChange('deletion', 'A deleted item'))}</li></ul>`,
  `<figure${tracked('insertion')}><img src="https://picsum.photos/240/120" alt="An inserted figure"><figcaption>${inlineChange('insertion', 'An inserted figure')}</figcaption></figure>`,
  `<figure${tracked('deletion')}><img src="https://picsum.photos/240/100" alt="A deleted figure"><figcaption>${inlineChange('deletion', 'A deleted figure')}</figcaption></figure>`,
  p(
    `Formatting changes: ${formatChange([], ['strong'], '<strong>made bold</strong>')}, ${formatChange(['em'], [], 'no longer italic')} and ${formatChange(['em'], ['strong'], '<strong>changed from italic to bold</strong>')}.`,
  ),
  `<section class="abstractSection">${p(inlineChange('insertion', 'An inserted paragraph inside an abstract.'), tracked('insertion'))}${p(inlineChange('deletion', 'A deleted paragraph inside an abstract.'), tracked('deletion'))}</section>`,
  `<p class="fundingsource"${tracked('insertion')}>${inlineChange('insertion', 'An inserted funding source')}</p>`,
  `<p class="fundingstatement"${tracked('deletion')}>${inlineChange('deletion', 'A deleted funding statement')}</p>`,
  p('An inserted table:'),
  table(
    allChanged('insertion', [
      ['Name', 'Role'],
      ['Ada', 'Author'],
    ]),
    tracked('insertion'),
  ),
  p('A deleted table:'),
  table(
    allChanged('deletion', [
      ['Round', 'Decision'],
      ['1', 'Revise'],
    ]),
    tracked('deletion'),
  ),
  p('Changes inside table cells:'),
  table([
    ['Change', 'Cell'],
    ['Inserted', `Text with ${inlineChange('insertion', 'inserted ')}words`],
    ['Deleted', `Text with ${inlineChange('deletion', 'deleted ')}words`],
    [
      'Formatted',
      `Text with ${formatChange([], ['strong'], '<strong>bold</strong>')} words`,
    ],
    ...allChanged('insertion', [['An inserted', 'row']]),
    ...allChanged('deletion', [['A deleted', 'row']]),
  ]),
].join(p(''))
// #endregion tracked samples

const headingLevels = [2, 3, 4, 5, 6]

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const sampleReference = (
  id: string,
  csl: Csl,
  text: string,
  original: string,
): string => {
  const structure = { ...csl, formattedCitation: `<p>${text}</p>` }

  const possibleStructures = {
    original: `<p class="ref">${escapeHtml(original)}</p>`,
    crossRef: [structure],
  }

  return `<p class="ref" id="${id}" data-valid="true" data-needs-validation="false" data-needs-review="false" data-original-text="${escapeHtml(
    possibleStructures.original,
  )}" data-structure="${escapeHtml(
    JSON.stringify(structure),
  )}" data-possible-structures="${escapeHtml(
    JSON.stringify(possibleStructures),
  )}">${escapeHtml(text)}</p>`
}

const sampleCallout = (id: string, refIds: string[], label: string): string =>
  `<span class="callout" id="${id}" data-citationitems="${escapeHtml(
    JSON.stringify(refIds.map(refId => ({ id: refId }))),
  )}" data-citationcallouttext="${escapeHtml(label)}">${escapeHtml(label)}</span>`

const citationValue = [
  `<p class="paragraph">Open publishing workflows let authors, editors and reviewers work on the same manuscript from submission to publication, instead of passing files back and forth by email ${sampleCallout('callout-1', ['ref-1'], '(Lovelace & Hopper, 2021)')}. The idea that a machine could take over the routine parts of that work is much older than the web: it goes back at least to the question of whether machines can think at all ${sampleCallout('callout-2', ['ref-2'], '(Turing, 1950)')}. Put the cursor at the end of a sentence and insert a callout to cite one of the references below.</p>`,
  `<p class="paragraph">Review pipelines benefit from the same discipline as software: every change is tracked, checked and reviewed before it is accepted ${sampleCallout('callout-3', ['ref-3', 'ref-1'], '(Hamilton et al., 2019; Lovelace & Hopper, 2021)')}. None of this is new in spirit. The first designs for general-purpose calculating engines already separated the instructions from the data they worked on ${sampleCallout('callout-4', ['ref-4'], '(Babbage, 1864)')}, which is exactly what a structured manuscript does with its content and its presentation.</p>`,
  sampleReference(
    'ref-1',
    {
      author: [
        { given: 'Ada', family: 'Lovelace' },
        { given: 'Grace', family: 'Hopper' },
      ],
      title: 'Open publishing workflows',
      issued: { raw: '2021' },
    },
    'Lovelace, A., Hopper, G. (2021). Open publishing workflows.',
    'Lovelace A, Hopper G. Open publishing workflows, 2021',
  ),
  sampleReference(
    'ref-2',
    {
      author: [{ given: 'Alan', family: 'Turing' }],
      title: 'Computing machinery and intelligence',
      issued: { raw: '1950' },
    },
    'Turing, A. (1950). Computing machinery and intelligence.',
    'A. M. Turing, Computing Machinery and Intelligence (1950)',
  ),
  sampleReference(
    'ref-3',
    {
      author: [
        { given: 'Margaret', family: 'Hamilton' },
        { given: 'Katherine', family: 'Johnson' },
        { given: 'Joan', family: 'Clarke' },
      ],
      title: 'Software assurance in review pipelines',
      issued: { raw: '2019' },
    },
    'Hamilton, M., Johnson, K., Clarke, J. (2019). Software assurance in review pipelines.',
    'Hamilton M et al. 2019. Software assurance in review pipelines',
  ),
  sampleReference(
    'ref-4',
    {
      author: [{ given: 'Charles', family: 'Babbage' }],
      title: 'Passages from the life of a philosopher',
      issued: { raw: '1864' },
    },
    'Babbage, C. (1864). Passages from the life of a philosopher.',
    'Charles Babbage - Passages from the Life of a Philosopher, 1864',
  ),
].join('')
// #endregion shared

// #region feature sets
const strongSet = only(strong)
const emphasisSet = only(emphasis)
const underlineSet = only(underline)
const strikethroughSet = only(strikethrough)
const codeSet = only(code)
const subscriptSet = only(subscript, superscript)
const superscriptSet = only(superscript, subscript)
const smallCapsSet = only(smallCaps)
const linkSet = only(link)
const headingsSet = only(headings)
const titleSet = only(title)
const blockQuoteSet = only(blockQuote)
const listsSet = only(lists)
const mathSet = only(math)
const tablesSet = only(tables)
const imagesSet = only(images)
const notesSet = only(notes)
const commentsSet = only(
  comments({ showTitle: true, initialComments: [initialComment] }),
)
const findAndReplaceSet = only(findAndReplace)
const askAiSet = only(
  askAi({
    transform: async ({ prompt }) => {
      await new Promise(resolve => {
        setTimeout(resolve, 1000)
      })

      return `<p>You asked: ${prompt}</p>`
    },
    customPrompts: ['Summarise this'],
  }),
)
const jatsTagsSet = only(jatsTags)
const yearOf = (csl: Csl): string =>
  typeof csl.issued === 'object' ? (csl.issued?.raw ?? '') : (csl.issued ?? '')

type CitationStyle =
  | 'apa'
  | 'council-of-science-editors-alphabetical'
  | 'chicago-note-bibliography'

const citationStyles: { value: CitationStyle; label: string }[] = [
  { value: 'apa', label: 'APA (author-date)' },
  { value: 'council-of-science-editors-alphabetical', label: 'CSE (numeric)' },
  { value: 'chicago-note-bibliography', label: 'Chicago (notes)' },
]

const familyNames = (csl: Csl): string[] =>
  (csl.author ?? []).map(({ family, given }) => family || given || '')

const fullNames = (csl: Csl): string =>
  (csl.author ?? [])
    .map(({ given, family }) => [given, family].filter(Boolean).join(' '))
    .join(', ')

const apaAuthors = (csl: Csl): string => {
  const names = familyNames(csl)
  if (names.length === 0) return csl.title ?? ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} & ${names[1]}`
  return `${names[0]} et al.`
}

const sortKey = (csl: Csl): string =>
  `${familyNames(csl)[0] ?? ''}${yearOf(csl)}`

const byAuthor = (a: Csl, b: Csl): number =>
  sortKey(a).localeCompare(sortKey(b))

const fakeCiteProc = async (
  style: CitationStyle,
  csl: Csl,
): Promise<{ formattedCitation: string }> => {
  const year = yearOf(csl) || 'n.d.'
  const name = csl.title ?? ''

  const authors = (csl.author ?? [])
    .map(({ given, family }) =>
      [family, given ? `${given[0]}.` : ''].filter(Boolean).join(', '),
    )
    .join(', ')

  const formatted = {
    apa: `${authors} (${year}). ${name}.`,
    'council-of-science-editors-alphabetical': `${authors.replace(/,(?= \w\.)/g, '').replace(/\./g, '')}. ${year}. ${name}.`,
    'chicago-note-bibliography': `${fullNames(csl)}. <i>${name}</i>. ${year}.`,
  }[style]

  return { formattedCitation: `<p>${formatted}</p>` }
}

const fakeFormatCallouts =
  (style: CitationStyle): FormatCallouts =>
  async (references, callouts) => {
    const dated = (references.items as Csl[])
      .filter(item => item.issued)
      .sort(byAuthor)

    const ids = dated.map(item => item.id as string)

    const label = (cited: Csl[]): string => {
      if (style === 'council-of-science-editors-alphabetical')
        return cited.map(item => ids.indexOf(item.id as string) + 1).join(',')

      if (style === 'chicago-note-bibliography')
        return `${cited.map(item => `${fullNames(item)}, ${item.title ?? ''} (${yearOf(item)})`).join('; ')}.`

      return `(${cited.map(item => `${apaAuthors(item)}, ${yearOf(item)}`).join('; ')})`
    }

    return {
      calloutTexts: callouts.flatMap(callout => {
        const cited = (callout.citationItems as CalloutItem[])
          .map(({ id }) => dated.find(item => item.id === id))
          .filter((item): item is Csl => !!item)
          .sort(byAuthor)

        return cited.length
          ? [{ id: callout.citationID, text: label(cited) }]
          : []
      }),
      orderedReferenceIds: ids,
    }
  }

const CitationStylePicker = ({
  value,
  onChange,
}: {
  value: CitationStyle
  onChange: (style: CitationStyle) => void
}): ReactNode => {
  const { view } = useWax()

  return (
    <Radio.Group
      buttonStyle="solid"
      onChange={(event): void => {
        onChange(event.target.value as CitationStyle)
        if (view) renumberCallouts(view.state, view.dispatch)
      }}
      options={citationStyles}
      optionType="button"
      size="small"
      value={value}
    />
  )
}

const citationStyle: { current: CitationStyle } = { current: 'apa' }

const delay = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms)
  })

const guessCsl = (text: string): Csl => {
  const plain = text
    .replace(/<[^>]*>/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim()

  const year = plain.match(/\b(19|20)\d{2}\b/)?.[0] ?? '2024'
  const [family = 'Unknown', ...rest] = plain.split(/[\s,.]+/).filter(Boolean)
  const given = rest.find(word => /^[A-Z]$/.test(word))
  const words = rest.filter(word => word !== year && word !== given)

  return {
    author: [{ given, family }],
    title: words.join(' ') || 'Untitled',
    issued: { raw: year },
  }
}

const withFormatting = async (csl: Csl): Promise<Csl> => ({
  ...csl,
  ...(await fakeCiteProc(citationStyle.current, csl)),
})

const fakeParseReference = async ({
  content,
}: {
  content: string
}): Promise<string> => {
  await delay(500)
  return JSON.stringify([await withFormatting(guessCsl(content))])
}

const knownDois: Record<string, Csl> = {
  '10.5555/hopper.1952': {
    author: [{ given: 'Grace', family: 'Hopper' }],
    title: 'The education of a computer',
    journalTitle: 'Proceedings of the ACM',
    issued: { raw: '1952' },
  },
  '10.5555/shannon.1948': {
    author: [{ given: 'Claude', family: 'Shannon' }],
    title: 'A mathematical theory of communication',
    journalTitle: 'Bell System Technical Journal',
    issued: { raw: '1948' },
  },
}

const fakeFindReference = async (
  text: string,
  useDatacite: boolean,
): Promise<Csl[] & { matches?: Csl[]; fromCrossref?: boolean }> => {
  await delay(900)

  if (useDatacite) {
    const doi = text.toLowerCase().replace(/[.,;]+$/, '')
    const known = knownDois[doi]
    const matches = known
      ? [await withFormatting({ ...known, DOI: doi, doi })]
      : []
    return Object.assign([], { matches, fromCrossref: false })
  }

  const guess = guessCsl(text)

  return Promise.all([
    withFormatting({
      ...guess,
      journalTitle: 'Journal of Examples',
      DOI: '10.5555/example.1',
    }),
    withFormatting({
      ...guess,
      author: [...(guess.author ?? []), { given: 'Ada', family: 'Lovelace' }],
      journalTitle: 'Proceedings of Examples',
      DOI: '10.5555/example.2',
    }),
  ])
}

const citationSet = only(
  citation({
    formatCallouts: (references, callouts) =>
      fakeFormatCallouts(citationStyle.current)(references, callouts),
    formatReference: csl => fakeCiteProc(citationStyle.current, csl),
    parseReference: fakeParseReference,
    findReference: fakeFindReference,
    getDataFromDatacite: true,
  }),
  superscript,
  subscript,
)

const Toolbar = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};

  > div {
    display: flex;
    gap: ${grid(2)};
  }
`

const CitationDemo = (): ReactNode => {
  const [style, setStyle] = useState(citationStyle.current)

  return (
    <Demo
      featureSet={citationSet}
      toolbar={
        <Toolbar>
          <div>
            Citation style:
            <CitationStylePicker
              onChange={(next): void => {
                citationStyle.current = next
                setStyle(next)
              }}
              value={style}
            />
          </div>
          <div>
            <Action
              command={setReference}
              isEnabled={canSetReference}
              node="reference"
            >
              Make reference
            </Action>
            <Action command={insertCallout}>Insert a callout</Action>
          </div>
        </Toolbar>
      }
      value={citationValue}
    />
  )
}
// #endregion feature sets

// #region controls
const HeadingButtons = (): ReactNode => (
  <>
    <Action
      action={['setBlockType', 'paragraph', { class: 'paragraph' }]}
      node="paragraph"
    >
      Make paragraph
    </Action>
    {headingLevels.map(level => (
      <Action
        action={['setBlockType', `heading${level}`]}
        key={level}
        node={`heading${level}`}
      >
        Make heading {level}
      </Action>
    ))}
  </>
)

const LinkControls = (): ReactNode => {
  const { state } = useWax()
  const [href, setHref] = useState('https://example.org')
  const active = getActiveLink(state)

  return (
    <>
      <PlainInput
        aria-label="Link address"
        onChange={(e): void => setHref(e.target.value)}
        value={href}
      />
      <Action command={setLink(href)}>Link the selection</Action>
      <Action command={removeLink}>Remove link</Action>
      <span>{active ? `Current link: ${active.href}` : 'No link here'}</span>
    </>
  )
}

const ImageControls = (): ReactNode => (
  <Action
    command={insertAssetImages([
      { url: 'https://picsum.photos/240/120', alt: 'A sample image' },
    ])}
  >
    Insert a sample image
  </Action>
)

const NoteList = (): ReactNode => {
  const { doc } = useWax().state
  const list = findNotes(doc)

  return (
    <InfoSection>
      <InfoHeader>Notes</InfoHeader>
      {list.length ? (
        <List>
          {list.map(note => (
            <li key={note.id}>
              {note.number}. {note.node.textContent || '(empty)'}
            </li>
          ))}
        </List>
      ) : (
        'No notes yet'
      )}
    </InfoSection>
  )
}

const CommentList = (): ReactNode => {
  const { state, view } = useWax()
  const list = getComments(state)

  useEffect(() => {
    if (!view) return
    const empty = list.filter(item => !item.data.conversation.length)

    empty.forEach(item =>
      replyToComment(item.id, {
        ...user,
        content: lorem.lorem.sentence(),
        timestamp: Date.now(),
      })(view.state, view.dispatch),
    )
  }, [list, view])

  return (
    <InfoSection>
      <InfoHeader>Comments</InfoHeader>
      {list.length ? (
        <List>
          {list.map(item => (
            <li key={item.id}>
              {item.data.conversation.map(entry => entry.content).join(' / ')}{' '}
              <PlainButton
                onClick={(): void => {
                  if (view) resolveComment(item.id)(view.state, view.dispatch)
                }}
                type="button"
              >
                Resolve
              </PlainButton>
            </li>
          ))}
        </List>
      ) : (
        'No comments yet'
      )}
    </InfoSection>
  )
}

const ShowChanges = (): ReactNode => {
  const { view, state } = useWax()

  return (
    <label htmlFor="show-changes">
      <input
        checked={!changesHidden(state)}
        id="show-changes"
        onChange={(e): void => {
          if (view)
            setChangesVisible(e.target.checked)(view.state, view.dispatch)
        }}
        type="checkbox"
      />{' '}
      Show changes
    </label>
  )
}

const FindControls = (): ReactNode => {
  const { state, view } = useWax()
  const [find, setFind] = useState('cat')
  const [replace, setReplace] = useState('dog')

  useEffect(() => {
    if (view)
      setSearch({ text: find, matchCase: false })(view.state, view.dispatch)
  }, [find, view])

  const matches = getMatches(state)
  const selected = matches.findIndex(match => isCurrentMatch(state, match))

  const run = (command: Command): void => {
    if (view) command(view.state, view.dispatch)
  }

  return (
    <>
      <Row>
        <PlainInput
          aria-label="Find"
          onChange={(e): void => setFind(e.target.value)}
          value={find}
        />
        <PlainInput
          aria-label="Replace with"
          onChange={(e): void => setReplace(e.target.value)}
          value={replace}
        />
        <span>{matches.length} matches</span>
      </Row>
      <Row>
        <PlainButton
          disabled={!matches.length}
          onClick={(): void =>
            run(selectMatch((selected + 1) % matches.length))
          }
          type="button"
        >
          Select the next match
        </PlainButton>
        <PlainButton
          disabled={selected < 0}
          onClick={(): void => run(replaceMatch(selected, replace))}
          type="button"
        >
          Replace the selected match
        </PlainButton>
        <PlainButton
          disabled={!matches.length}
          onClick={(): void => run(replaceAll(replace))}
          type="button"
        >
          Replace all
        </PlainButton>
      </Row>
    </>
  )
}

const AskAiControls = (): ReactNode => {
  const { state, view } = useWax()
  const range = getAskAiRange(state)

  const run = (command: Command): void => {
    if (view) command(view.state, view.dispatch)
  }

  const answer = (): void => {
    if (!range) return
    const asked = state.doc.textBetween(range.from, range.to)
    run(insertAiResult(`<p>${asked.toUpperCase()}</p>`, true))
  }

  return (
    <>
      <PlainButton
        disabled={!openAskAi()(state)}
        onClick={(): void => run(openAskAi())}
        type="button"
      >
        Open the assistant on the selection
      </PlainButton>
      <PlainButton disabled={!range} onClick={answer} type="button">
        Replace it with a (pretend) answer
      </PlainButton>
      <PlainButton
        disabled={!range}
        onClick={(): void => run(closeAskAi())}
        type="button"
      >
        Close the assistant
      </PlainButton>
    </>
  )
}

const JatsButtons = (): ReactNode => (
  <>
    {Object.entries(jatsCommands).map(([name, { run, node, mark }]) => (
      <Action command={run} key={name} mark={mark} node={node}>
        {name}
      </Action>
    ))}
  </>
)

// #endregion controls

// #region interactive demos
const TrackChangesDemo = (): ReactNode => {
  const [suggesting, setSuggesting] = useState(true)

  const featureSet = useMemo(
    () =>
      only(
        strong,
        emphasis,
        title,
        headings,
        lists,
        images,
        tables,
        jatsTags,
        trackChanges({
          enabled: suggesting,
          user: { userId: user.userId, username: user.displayName },
        }),
      ),
    [suggesting],
  )

  return (
    <Demo
      featureSet={featureSet}
      toolbar={
        <>
          <label htmlFor="suggesting">
            <input
              checked={suggesting}
              id="suggesting"
              onChange={(e): void => setSuggesting(e.target.checked)}
              type="checkbox"
            />{' '}
            Suggesting
          </label>
          <ShowChanges />
          <Action action={['toggleMark', 'strong']} mark="strong">
            Make bold
          </Action>
          <Action action={['setBlockType', 'heading2']}>Make heading 2</Action>
          <Action command={insertTable(2, 2)} isEnabled={canInsertTable}>
            Insert a 2×2 table
          </Action>
          <Action
            command={jatsCommands.fundingSource.run}
            node={jatsCommands.fundingSource.node}
          >
            Make funding source
          </Action>
          <Action
            command={jatsCommands.abstract.run}
            node={jatsCommands.abstract.node}
          >
            Wrap in abstract
          </Action>
        </>
      }
      value={trackChangesSample}
    />
  )
}

const people: MentionUser[] = [
  { id: 'ada', username: 'ada' },
  { id: 'grace', username: 'grace' },
  { id: 'katherine', username: 'katherine' },
  { id: 'margaret', username: 'margaret' },
]

const mentionFeatures = only(mention({ users: (): MentionUser[] => people }))

const MentionDemo = (): ReactNode => (
  <Demo
    featureSet={mentionFeatures}
    side={
      <InfoSection>
        <InfoHeader>People who can be mentioned:</InfoHeader>
        <Output>
          {people.map(person => `@${person.username}`).join('\n')}
        </Output>
      </InfoSection>
    }
    value={[
      '<p>Thanks <span class="mention-tag" id="ada">@ada</span>, the figures look good now.</p>',
      '<p>Type @ followed by a name. Use the arrow keys and Enter, or click, to pick one.</p>',
    ].join('')}
  />
)

const variables: HandlebarsVariable[] = [
  {
    value: 'author.name',
    label: 'Author name',
    form: 'submission',
    type: 'text',
  },
  {
    value: 'manuscript.title',
    label: 'Title',
    form: 'submission',
    type: 'text',
  },
  { value: 'manuscript.link', label: 'Link', form: 'submission', type: 'link' },
]

const handlebarsFeatures = only(
  handlebars({ variables: (): HandlebarsVariable[] => variables }),
)

const HandlebarsDemo = (): ReactNode => (
  <Demo
    featureSet={handlebarsFeatures}
    side={
      <InfoSection>
        <InfoHeader>Available variables:</InfoHeader>
        <Output>{variables.map(variableText).join('\n')}</Output>
      </InfoSection>
    }
    value={[
      '<p>Dear <span class="handlebars submission-form">{{ author.name }}</span>, thank you for your submission.</p>',
      '<p>Type {{ to insert a template variable. Use the arrow keys and Enter, or click, to pick one.</p>',
    ].join('')}
  />
)

const SubmitOnEnterDemo = (): ReactNode => {
  const [messages, setMessages] = useState<string[]>([])

  const [featureSet] = useState(() =>
    only(
      lists,
      submitOnEnter({
        onSubmit: (html: string): void => setMessages(list => [...list, html]),
      }),
    ),
  )

  return (
    <Demo
      featureSet={featureSet}
      showHtml={false}
      side={
        <InfoSection>
          <InfoHeader>Sent on Enter:</InfoHeader>
          <Output>{messages.join('\n') || 'nothing yet'}</Output>
        </InfoSection>
      }
      toolbar={<Action command={toggleBulletList}>Make a bullet list</Action>}
      value="<p>Type a message and press Enter. Shift-Enter adds a line break.</p>"
    />
  )
}

type Collaborator = { doc: Doc; awareness: Awareness }

type AwarenessChange = { added: number[]; updated: number[]; removed: number[] }

const relayDoc = (from: Doc, to: Doc): void => {
  from.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== to) applyUpdate(to, update, from)
  })
}

const relayAwareness = (from: Awareness, to: Awareness): void => {
  from.on(
    'update',
    ({ added, updated, removed }: AwarenessChange, origin: unknown) => {
      if (origin === to) return
      const changed = [...added, ...updated, ...removed]
      applyAwarenessUpdate(to, encodeAwarenessUpdate(from, changed), from)
    },
  )
}

const collaborator = (name: string, color: string): Collaborator => {
  const doc = new Doc()
  const awareness = new Awareness(doc)
  awareness.setLocalStateField('user', { name, color })
  return { doc, awareness }
}

const createCollaborators = (): [Collaborator, Collaborator] => {
  const ada = collaborator('Ada', '#4363d8')
  const grace = collaborator('Grace', '#f58231')

  relayDoc(ada.doc, grace.doc)
  relayDoc(grace.doc, ada.doc)
  relayAwareness(ada.awareness, grace.awareness)
  relayAwareness(grace.awareness, ada.awareness)

  return [ada, grace]
}

const yjsSetFor = ({ doc, awareness }: Collaborator): FeatureSet =>
  only(strong, yjs({ type: doc.getXmlFragment('prosemirror'), awareness }))

const YjsDemo = (): ReactNode => {
  const [sets] = useState(() => createCollaborators().map(yjsSetFor))

  return (
    <Columns>
      {sets.map((featureSet, index) => (
        <WaxProvider featureSet={featureSet} key={index}>
          <Wrapper>
            <Bar>
              <Action action={['toggleMark', 'strong']} mark="strong">
                Make bold
              </Action>
            </Bar>
            <Surface />
          </Wrapper>
        </WaxProvider>
      ))}
    </Columns>
  )
}
// #endregion interactive demos

const meta = preview.meta({
  component: Demo,
  parameters: { docs: { source: { type: 'code' } } },
})

/**
 * `strong`: bold (`<strong>`), Mod-b.
 *
 * None of the stories here use the ready-made Wax UI components: features are
 * driven by plain commands that any UI can call, whether a plain button, a
 * menu item, a keyboard shortcut, or nothing at all. Marks and common block
 * changes need nothing from their feature: `useWax()` gives generic commands
 * by name (`commands.toggleMark('strong')`, `commands.setBlockType('heading2')`,
 * `commands.wrapIn('blockquote')`, …), matching `can.*` checks, and
 * `isMarkActive` / `isNodeActive`.
 */
export const Strong = meta.story({
  render: () => (
    <Demo
      featureSet={strongSet}
      toolbar={
        <Action action={['toggleMark', 'strong']} mark="strong">
          Make bold
        </Action>
      }
      value="<p>Select text and make it <strong>bold</strong>.</p>"
    />
  ),
})

/**
 * `emphasis`: italic (`<em>`), Mod-i.
 */
export const Emphasis = meta.story({
  render: () => (
    <Demo
      featureSet={emphasisSet}
      toolbar={
        <Action action={['toggleMark', 'em']} mark="em">
          Make italic
        </Action>
      }
      value="<p>Select text and make it <em>italic</em>.</p>"
    />
  ),
})

/**
 * `underline`: `<u>`, Mod-u.
 */
export const Underline = meta.story({
  render: () => (
    <Demo
      featureSet={underlineSet}
      toolbar={
        <Action action={['toggleMark', 'underline']} mark="underline">
          Underline
        </Action>
      }
      value="<p>Select text and <u>underline</u> it.</p>"
    />
  ),
})

/**
 * `strikethrough`: `<span class="strikethrough">`.
 */
export const Strikethrough = meta.story({
  render: () => (
    <Demo
      featureSet={strikethroughSet}
      toolbar={
        <Action action={['toggleMark', 'strikethrough']} mark="strikethrough">
          Strike through
        </Action>
      }
      value='<p>Select text and <span class="strikethrough">strike</span> it through.</p>'
    />
  ),
})

/**
 * `code`: inline `<code>`.
 */
export const Code = meta.story({
  render: () => (
    <Demo
      featureSet={codeSet}
      toolbar={
        <Action action={['toggleMark', 'code']} mark="code">
          Mark as code
        </Action>
      }
      value="<p>Select text and mark it as <code>code</code>.</p>"
    />
  ),
})

/**
 * `subscript`: `<sub>`. Subscript and superscript exclude each other, so the
 * story includes superscript too.
 */
export const Subscript = meta.story({
  render: () => (
    <Demo
      featureSet={subscriptSet}
      toolbar={
        <Action action={['toggleMark', 'subscript']} mark="subscript">
          Make subscript
        </Action>
      }
      value="<p>H<sub>2</sub>O. Select text to make it subscript.</p>"
    />
  ),
})

/**
 * `superscript`: `<sup>`. Subscript and superscript exclude each other, so the
 * story includes subscript too.
 */
export const Superscript = meta.story({
  render: () => (
    <Demo
      featureSet={superscriptSet}
      toolbar={
        <Action action={['toggleMark', 'superscript']} mark="superscript">
          Make superscript
        </Action>
      }
      value="<p>E = mc<sup>2</sup>. Select text to make it superscript.</p>"
    />
  ),
})

/**
 * `smallCaps`: `<span class="small-caps">`.
 */
export const SmallCaps = meta.story({
  render: () => (
    <Demo
      featureSet={smallCapsSet}
      toolbar={
        <Action action={['toggleMark', 'smallcaps']} mark="smallcaps">
          Make small caps
        </Action>
      }
      value='<p>Select text to make it <span class="small-caps">small caps</span>.</p>'
    />
  ),
})

/**
 * `link`: `<a href>`. Typing a URL followed by a space also turns it into a
 * link.
 */
export const Link = meta.story({
  render: () => (
    <Demo
      featureSet={linkSet}
      toolbar={<LinkControls />}
      value='<p>A <a href="https://example.com">link</a>. Select text to add one, or type https://example.org and a space.</p>'
    />
  ),
})

/**
 * `headings`: `<h2>` to `<h6>`. With track changes in the feature set they also
 * get the attributes it needs (see TrackChanges).
 */
export const Headings = meta.story({
  render: () => (
    <Demo
      featureSet={headingsSet}
      toolbar={<HeadingButtons />}
      value="<h2>A heading</h2><p>Put the cursor in a paragraph and pick a heading level.</p>"
    />
  ),
})

/**
 * `title`: a single `<h1>` per document. Enter at the end of the title moves
 * to a new paragraph. With track changes in the feature set it also gets the
 * attributes it needs.
 */
export const Title = meta.story({
  render: () => (
    <Demo
      featureSet={titleSet}
      toolbar={
        <>
          <Action
            action={['setBlockType', 'title']}
            isEnabled={canSetTitle}
            node="title"
          >
            Make title
          </Action>
          <Action
            action={['setBlockType', 'paragraph', { class: 'paragraph' }]}
            node="paragraph"
          >
            Make paragraph
          </Action>
        </>
      }
      value="<h1>The title</h1><p>Only one title is allowed: the button is disabled while one exists.</p>"
    />
  ),
})

/**
 * `blockQuote`: `<blockquote>`.
 */
export const BlockQuote = meta.story({
  render: () => (
    <Demo
      featureSet={blockQuoteSet}
      toolbar={
        <>
          <Action action={['wrapIn', 'blockquote']} node="blockquote">
            Quote
          </Action>
          <Action action={['lift']}>Lift out of the quote</Action>
        </>
      }
      value="<blockquote><p>A quote.</p></blockquote><p>Put the cursor here and wrap it in a quote.</p>"
    />
  ),
})

/**
 * `lists`: bullet and ordered lists. Enter splits list items, Mod-] and Mod-[
 * indent and outdent, Shift-Ctrl-8 and Shift-Ctrl-9 wrap in a list.
 */
export const Lists = meta.story({
  render: () => (
    <Demo
      featureSet={listsSet}
      toolbar={
        <>
          <Action command={toggleBulletList} node="bulletlist">
            Bullet list
          </Action>
          <Action command={toggleOrderedList} node="orderedlist">
            Numbered list
          </Action>
          <Action command={indentListItem}>Indent</Action>
          <Action command={outdentListItem}>Outdent</Action>
          <Action action={['joinUp']}>Join with the item above</Action>
        </>
      }
      value="<ul><li><p>First item</p></li><li><p>Second item</p></li></ul><p>Turn this paragraph into a list.</p>"
    />
  ),
})

/**
 * `math`: inline math between dollar signs (`$x^2$`) and display math
 * (`$$` followed by a space on an empty line), rendered with MathJax. Click
 * rendered math to edit its source. It has no commands, only input rules.
 */
export const MathStory = meta.story({
  name: 'Math',
  render: () => (
    <Demo
      featureSet={mathSet}
      value='<p>Inline math: <math-inline class="math-node">e^{i\pi} + 1 = 0</math-inline>. Type $a^2 + b^2$ to add more.</p><math-display class="math-node">\sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}</math-display><p>Broken math (hover for the error): <math-inline class="math-node">\frac{1}{2</math-inline>.</p><p>Empty math: <math-inline class="math-node"></math-inline>.</p><p>Long inline math scrolls instead of overflowing: <math-inline class="math-node">f(x) = a_0 + a_1 x + a_2 x^2 + a_3 x^3 + a_4 x^4 + a_5 x^5 + a_6 x^6 + a_7 x^7 + a_8 x^8 + a_9 x^9 + a_{10} x^{10} + a_{11} x^{11} + a_{12} x^{12} + a_{13} x^{13} + a_{14} x^{14} + a_{15} x^{15} + a_{16} x^{16}</math-inline></p>'
    />
  ),
})

/**
 * `tables`: tables with an optional caption, Tab and Shift-Tab to move between
 * cells. Put the cursor in a table and use the ⋯ buttons on the table and the
 * current cell for the row, column, header and caption commands.
 */
export const Tables = meta.story({
  render: () => (
    <Demo
      featureSet={tablesSet}
      toolbar={
        <Action command={insertTable(3, 3)} isEnabled={canInsertTable}>
          Insert a 3×3 table
        </Action>
      }
      value={[
        '<table><caption><p>Captions are optional.</p></caption><tbody>',
        '<tr><th><p>Name</p></th><th><p>Role</p></th><th><p>Status</p></th></tr>',
        '<tr><td><p>Ada</p></td><td><p>Author</p></td><td><p>Submitted</p></td></tr>',
        '<tr><td><p>Grace</p></td><td><p>Reviewer</p></td><td><p>Invited</p></td></tr>',
        '</tbody></table>',
        '<p>Each reviewer is invited separately and can accept or decline.</p>',
        '<table><tbody>',
        '<tr><th><p>Round</p></th><th><p>Decision</p></th></tr>',
        '<tr><td><p>1</p></td><td><p>Revise</p></td></tr>',
        '<tr><td><p>2</p></td><td><p>Accept</p></td></tr>',
        '</tbody></table>',
        '<p>A header column labels each row.</p>',
        '<table><tbody>',
        '<tr><th><p>Submitted</p></th><td><p>12</p></td><td><p>18</p></td></tr>',
        '<tr><th><p>Accepted</p></th><td><p>5</p></td><td><p>9</p></td></tr>',
        '<tr><th><p>Rejected</p></th><td><p>7</p></td><td><p>9</p></td></tr>',
        '</tbody></table>',
        '<p>Tables can also have no header at all.</p>',
        '<table><tbody>',
        '<tr><td><p>Alpha</p></td><td><p>Beta</p></td></tr>',
        '<tr><td><p>Gamma</p></td><td><p>Delta</p></td></tr>',
        '</tbody></table>',
        '<p>Tables wider than the editor scroll sideways.</p>',
        '<table><tbody>',
        '<tr><th data-colwidth="300"><p>Manuscript</p></th><th data-colwidth="300"><p>Submitted</p></th><th data-colwidth="300"><p>First decision</p></th><th data-colwidth="300"><p>Revised</p></th><th data-colwidth="300"><p>Accepted</p></th></tr>',
        '<tr><td data-colwidth="300"><p>Soil microbes</p></td><td data-colwidth="300"><p>3 March</p></td><td data-colwidth="300"><p>28 March</p></td><td data-colwidth="300"><p>15 April</p></td><td data-colwidth="300"><p>2 May</p></td></tr>',
        '</tbody></table>',
      ].join('')}
    />
  ),
})

/**
 * `images`: figures with an image and an optional caption. Images are
 * inserted from already uploaded assets with `insertAssetImages`. Select an
 * image to edit its alternative text in the overlay.
 */
export const Images = meta.story({
  render: () => (
    <Demo
      featureSet={imagesSet}
      toolbar={<ImageControls />}
      value='<p>Upload an image, or select this one.</p><figure><img src="https://picsum.photos/320/160" alt="A placeholder image"><figcaption>A caption</figcaption></figure><p>This one has no caption yet.</p><figure><img src="https://picsum.photos/240/100" alt="An image without a caption"></figure><p>A large image is scaled down to fit the editor.</p><figure><img src="https://picsum.photos/2400/1200" alt="A large image"><figcaption>A large image</figcaption></figure>'
    />
  ),
})

/**
 * `notes`: footnotes. The marker sits in the text and the note's content lives
 * inside it; `findNotes` lists them with their numbers.
 */
export const Notes = meta.story({
  render: () => (
    <Demo
      featureSet={notesSet}
      side={<NoteList />}
      toolbar={<Action command={insertNote}>Insert a note</Action>}
      value='<p>A sentence with a note<footnote id="note-1">The note text.</footnote>. Put the cursor somewhere and add another.</p>'
    />
  ),
})

/**
 * `comments`: comment threads on selected text. Select some text and use the
 * bubble (or Mod-Alt-M) to open a thread with `addComment`; `replyToComment`
 * adds to it and `resolveComment` removes it.
 */
export const Comments = meta.story({
  render: () => (
    <Demo
      featureSet={commentsSet}
      side={<CommentList />}
      value={commentParagraphs}
    />
  ),
})

/**
 * `trackChanges`: suggesting mode, where insertions, deletions and formatting
 * changes are recorded instead of applied. The sample shows inline insertions
 * and deletions, and inserted and deleted blocks of every type that can carry
 * block-level changes: title, paragraph, headings 2 to 6, bullet and numbered
 * lists, list items, figures, tables and JATS blocks and sections, plus a
 * block type change. The `enabled` and `user` options
 * can change at any time (the feature's `sync` applies them). With track
 * changes in the feature set, paragraphs, headings, the title, lists and
 * figures get the attributes for block-level changes; without it they don't.
 */
export const TrackChanges = meta.story({
  render: () => <TrackChangesDemo />,
})

/**
 * `findAndReplace`: highlights matches of the search text and replaces one or
 * all of them.
 */
export const FindAndReplaceStory = meta.story({
  name: 'Find And Replace',
  render: () => (
    <Demo
      featureSet={findAndReplaceSet}
      toolbar={<FindControls />}
      value="<p>Find the word cat. The cat sat on the mat next to another cat.</p>"
    />
  ),
})

/**
 * `askAi`: `openAskAi` keeps the selected range highlighted and opens the
 * assistant on it (also from the selection bubble and Mod-Alt-I).
 * `insertAiResult` inserts or replaces the range with an answer, here the
 * range upper-cased. `closeAskAi` closes it.
 */
export const AskAi = meta.story({
  render: () => (
    <Demo
      featureSet={askAiSet}
      toolbar={<AskAiControls />}
      value="<p>Select this sentence and ask for an answer.</p>"
    />
  ),
})

/**
 * `jatsTags`: the JATS sections and inline tags (front matter, abstract,
 * appendix, funding, keywords, glossary and so on), each available as a
 * command in `jatsCommands`.
 */
export const JatsTags = meta.story({
  render: () => (
    <Demo
      featureSet={jatsTagsSet}
      toolbar={<JatsButtons />}
      value='<section class="abstractSection"><p class="paragraph">An abstract.</p></section><p class="keyword-list">Keywords: <span class="keyword">open publishing</span></p><p class="paragraph">Select text or put the cursor here and apply a tag.</p>'
    />
  ),
})

/**
 * `citation`: references (`<p class="ref">`) and in-text callouts pointing
 * at them. A reference keeps its original text and, once validated,
 * structured data. Insert a callout, then select it to choose which
 * references it cites. Callout labels come from the group's citation style
 * (APA by default); switch styles from the toolbar to see the labels a fake of
 * the server returns for each.
 *
 * DOI lookups are on (the group's "get data from DataCite" setting). The fake
 * knows `10.5555/hopper.1952` and `10.5555/shannon.1948`. Type a reference
 * that contains one, e.g. `Hopper G. Education of a computer.
 * doi:10.5555/hopper.1952`, and make it a reference: it becomes valid with the
 * DOI's data and keeps your text. A paragraph that is only a DOI is replaced
 * with the formatted reference. Other DOIs fall back to the normal lookup.
 */
export const Citation = meta.story({
  render: () => <CitationDemo />,
})

/**
 * `mention`: `@` mentions. Give it a function that returns the people who can
 * be mentioned. Typing `@` opens a picker at the caret, filtered by what
 * follows; pick with the arrow keys and Enter, or by clicking.
 */
export const Mention = meta.story({
  render: () => <MentionDemo />,
})

/**
 * `handlebars`: template variables. Give it a function that returns the
 * available variables. Typing `{{` opens a picker at the caret, filtered by
 * what follows; the chosen variable is inserted as a handlebars expression.
 */
export const Handlebars = meta.story({
  render: () => <HandlebarsDemo />,
})

/**
 * `submitOnEnter`: for chat inputs. Enter sends the content as HTML and clears
 * the editor, except inside a list, where it still adds items. Shift-Enter
 * adds a line break, and an empty editor sends nothing.
 */
export const SubmitOnEnter = meta.story({
  render: () => <SubmitOnEnterDemo />,
})

/**
 * `yjs`: collaborative editing. The two editors here are bound to two Yjs
 * documents that sync with each other, as two browsers would through a
 * server. Yjs owns the content (`value` is ignored).
 */
export const Yjs = meta.story({
  render: () => <YjsDemo />,
})
