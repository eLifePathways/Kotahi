import { toggleMark, wrapIn } from 'prosemirror-commands'
import { NodeRange, type MarkSpec, type NodeSpec } from 'prosemirror-model'
import type { Command } from 'prosemirror-state'
import { liftTarget } from 'prosemirror-transform'
import { css } from 'styled-components'
import { grid, th } from '@coko/client'

import {
  parseTrackedBlock,
  trackedBlockAttrs,
  trackedBlockDOM,
} from './helpers'
import { setBlockType, type WaxFeature } from '../editor'

const trackedSpec = (tag: string, tracked: boolean): Partial<NodeSpec> =>
  tracked
    ? {
        attrs: trackedBlockAttrs,
        parseDOM: [{ tag, getAttrs: parseTrackedBlock }],
      }
    : { parseDOM: [{ tag }] }

const jatsSection = (
  className: string,
  tracked: boolean,
  content = 'block+',
): NodeSpec => ({
  ...trackedSpec(`section.${className}`, tracked),
  content,
  group: 'jatsSection',
  defining: true,
  toDOM: node => [
    'section',
    { class: className, ...trackedBlockDOM(node.attrs) },
    0,
  ],
})

const jatsBlock = (
  className: string,
  title: string,
  tracked: boolean,
): NodeSpec => ({
  ...trackedSpec(`p.${className}`, tracked),
  content: 'inline*',
  group: 'block',
  defining: true,
  toDOM: node => [
    'p',
    { class: className, title, ...trackedBlockDOM(node.attrs) },
    0,
  ],
})

const jatsMark = (
  className: string,
  title: string,
  spec: MarkSpec,
): MarkSpec => ({
  ...spec,
  parseDOM: [{ tag: `span.${className}` }],
  toDOM: () => ['span', { class: className, title }, 0],
})

const citationPart = (className: string, title: string): MarkSpec =>
  jatsMark(className, title, {
    group: 'citationMarks',
    excludes: 'citationMarks',
  })

const jatsNodes = ({
  tracked,
}: {
  tracked: boolean
}): Record<string, NodeSpec> => ({
  doc: { content: '(block | jatsSection)+' },
  refList: jatsSection('reflist', tracked),
  appendix: jatsSection('appendix', tracked),
  frontMatter: jatsSection(
    'frontmatter',
    tracked,
    '(block | abstractSection)+',
  ),
  awardId: jatsBlock('awardid', 'Award ID', tracked),
  fundingSource: jatsBlock('fundingsource', 'Funding Source', tracked),
  fundingStatement: jatsBlock('fundingstatement', 'Funding Statement', tracked),
  abstractSection: jatsSection('abstractSection', tracked),
  acknowledgementsSection: jatsSection('acknowledgementsSection', tracked),
  keywordList: jatsBlock('keyword-list', 'Keyword list', tracked),
  glossarySection: jatsSection('glossary', tracked),
})

const jatsMarks: Record<string, MarkSpec> = {
  mixedCitationSpan: jatsMark('mixed-citation', 'Mixed Citation', {
    excludes: 'mixedCitationSpan',
  }),
  articleTitle: citationPart('article-title', 'Article Title'),
  journalTitle: citationPart('journal-title', 'Journal Title'),
  authorGroup: jatsMark('author-group', 'Author Group', {
    group: 'citationMarks',
    excludes: 'authorGroup',
  }),
  authorName: citationPart('author-name', 'Author Name'),
  citationLabel: citationPart('citation-label', 'Citation Label'),
  volume: citationPart('volume', 'Volume'),
  issue: citationPart('issue', 'Issue'),
  year: citationPart('year', 'Year'),
  firstPage: citationPart('first-page', 'First Page'),
  lastPage: citationPart('last-page', 'Last Page'),
  doi: {
    group: 'citationMarks',
    excludes: 'citationMarks',
    inclusive: false,
    parseDOM: [{ tag: 'a.doi' }],
    toDOM: () => ['a', { class: 'doi', href: '', title: 'DOI' }, 0],
  },
  keyword: jatsMark('keyword', 'Keyword', { excludes: 'keyword' }),
  glossaryTerm: jatsMark('glossary-term', 'Glossary term', {
    excludes: 'glossaryTerm',
  }),
}

export type JatsCommand = {
  run: Command
  node?: string
  mark?: string
}

const unwrap =
  (name: string): Command =>
  (state, dispatch) => {
    const { $from } = state.selection

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth)

      if (node.type.name === name) {
        const { doc } = state
        const start = $from.start(depth)
        const range = new NodeRange(
          doc.resolve(start),
          doc.resolve(start + node.content.size),
          depth,
        )
        const target = liftTarget(range)
        if (target === null) return false

        dispatch?.(state.tr.lift(range, target).scrollIntoView())
        return true
      }
    }

    return false
  }

const section = (name: string): JatsCommand => ({
  run: (state, dispatch) =>
    unwrap(name)(state, dispatch) ||
    wrapIn(state.schema.nodes[name])(state, dispatch),
  node: name,
})

const block = (name: string): JatsCommand => ({
  run: (state, dispatch): boolean => {
    const { from, to } = state.selection
    let tagged = true

    state.doc.nodesBetween(from, to, node => {
      if (node.isTextblock && node.type.name !== name) tagged = false
      return !node.isTextblock
    })

    return setBlockType(tagged ? 'paragraph' : name)(state, dispatch)
  },
  node: name,
})

const mark = (name: string): JatsCommand => ({
  run: (state, dispatch) =>
    !state.selection.empty &&
    toggleMark(state.schema.marks[name])(state, dispatch),
  mark: name,
})

export const jatsCommands = {
  frontMatter: section('frontMatter'),
  abstract: section('abstractSection'),
  fundingSource: block('fundingSource'),
  awardId: block('awardId'),
  fundingStatement: block('fundingStatement'),
  keywordList: block('keywordList'),
  keyword: mark('keyword'),
  appendix: section('appendix'),
  acknowledgements: section('acknowledgementsSection'),
  glossarySection: section('glossarySection'),
  glossaryTerm: mark('glossaryTerm'),
  refList: section('refList'),
}

const blockLabels: Record<string, string> = {
  'section.frontmatter': 'Front matter',
  'section.abstractSection': 'Abstract',
  'section.acknowledgementsSection': 'Acknowledgements',
  'section.appendix': 'Appendix',
  'section.glossary': 'Glossary',
  'section.reflist': 'Reference list',
  'p.fundingsource': 'Funding source',
  'p.fundingstatement': 'Funding statement',
  'p.awardid': 'Award ID',
  'p.keyword-list': 'Keyword list',
}

const inlineLabels: Record<string, string> = {
  'span.mixed-citation': 'Mixed citation',
  'span.citation-label': 'Citation label',
  'span.author-group': 'Author group',
  'span.author-name': 'Author name',
  'span.article-title': 'Article title',
  'span.journal-title': 'Journal title',
  'span.volume': 'Volume',
  'span.issue': 'Issue',
  'span.year': 'Year',
  'span.first-page': 'First page',
  'span.last-page': 'Last page',
  'a.doi': 'DOI',
  'span.keyword': 'Keyword',
  'span.glossary-term': 'Glossary term',
}

const labelVariable = (selector: string): string =>
  `--jats-${selector.split('.')[1]}`

const labelContent = (labels: Record<string, string>): string =>
  Object.entries(labels)
    .map(
      ([selector, label]) =>
        `:where(&) ${selector}::before { content: var(${labelVariable(selector)}, '${label}'); }`,
    )
    .join('\n')

const cssString = (text: string): string =>
  `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`

export const jatsLabelStyle = (
  translate: (label: string) => string,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries({ ...blockLabels, ...inlineLabels }).map(
      ([selector, label]) => [
        labelVariable(selector),
        cssString(translate(label)),
      ],
    ),
  )

const blocks = Object.keys(blockLabels).join(', ')
const inlines = Object.keys(inlineLabels).join(', ')

const label = css`
  color: ${th('colorTextPlaceholder')};
  font-family: ${th('fontInterface')};
  font-size: calc(${th('fontSizeBaseSmaller')} * 0.9);
  font-style: normal;
  font-weight: 500;
  letter-spacing: 0.04em;
  line-height: 1.5;
  pointer-events: none;
  text-decoration: none;
  text-transform: uppercase;
  user-select: none;
  white-space: nowrap;
`

const styles = css`
  :where(&) :is(${blocks}) {
    border-left: 3px solid ${th('colorBorder')};
    padding-left: ${grid(2)};
    padding-top: calc(${th('fontSizeBaseSmaller')} * 0.9 * 1.5);
    position: relative;
  }

  :where(&) :is(${blocks})::before {
    ${label}
    left: ${grid(2)};
    position: absolute;
    top: 0;
  }

  :where(&) :is(${blocks})[data-track] {
    border-left-color: ${th('colorWarning')};
    padding-left: ${grid(2)};
  }

  :where(&) :is(${blocks})[data-track*='"type":"insertion"'] {
    border-left-color: ${th('colorSuccess')};
  }

  :where(&) :is(${blocks})[data-track*='"type":"deletion"'] {
    border-left-color: ${th('colorError')};
  }

  :where(&.track-changes-hidden) :is(${blocks})[data-track] {
    border-left-color: ${th('colorBorder')};
  }

  :where(&) :is(${blocks})[data-track]::before {
    border-left: 0;
    display: block;
    height: auto;
  }

  :where(&) :is(${blocks})[data-track-label]::after {
    left: auto;
    right: 0;
  }

  :where(&) :is(${inlines}) {
    background-color: color-mix(
      in srgb,
      ${th('colorPrimary')} 15%,
      transparent
    );
    border-radius: ${th('borderRadius')};
    display: inline-flex;
    padding: 0 ${grid(1)} 0 0;
    vertical-align: bottom;
  }

  :where(&) :is(${inlines})::before {
    ${label}
    align-items: center;
    background-color: ${th('colorPrimary')};
    border-radius: ${th('borderRadius')} 0 0 ${th('borderRadius')};
    color: ${th('colorTextReverse')};
    display: flex;
    margin-right: ${grid(1)};
    padding: 0 ${grid(1)};
  }

  ${labelContent(blockLabels)}
  ${labelContent(inlineLabels)}
`

const jatsTags: WaxFeature = {
  name: 'jatsTags',
  styles,
  nodes: jatsNodes,
  marks: jatsMarks,
}

export default jatsTags
