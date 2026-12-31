import { useState, type ReactElement } from 'react'
import type { Node } from 'prosemirror-model'
import styled from 'styled-components'
import { grid } from '@coko/client'

import preview from '../../.storybook/preview'
import {
  ChatWaxEditor,
  FullWaxField,
  ManuscriptWaxEditor,
  SimpleWaxEditor,
} from '../../app/ui/wax/layouts'
import { manuscriptFeatureSet } from '../../app/ui/wax/layouts/ManuscriptWaxEditor'
import buildSchema from '../../app/ui/wax/editor/schema'
import { parse } from '../../app/ui/wax/editor/htmlFormat'
import type { Comment } from '../../app/ui/wax/features/comments'
import useAutosave, { combineAutosave } from '../../app/hooks/useAutosave'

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

const contentValue =
  '<h2>About the journal</h2><p class="paragraph">The journal publishes <strong>open access</strong> research. Read the <a href="https://example.com">submission guidelines</a> before submitting.</p><ul><li data-listnumber=""><p class="paragraph">Original research</p></li><li data-listnumber=""><p class="paragraph">Reviews</p></li></ul><table><tbody><tr><th><p class="paragraph">Article type</p></th><th><p class="paragraph">Word limit</p></th></tr><tr><td><p class="paragraph">Research</p></td><td><p class="paragraph">8000</p></td></tr><tr><td><p class="paragraph">Review</p></td><td><p class="paragraph">6000</p></td></tr></tbody></table>'

const sampleImage = {
  url: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><rect width="320" height="160" fill="#dbe7df"/><text x="160" y="88" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#3d6b4f">Sample image</text></svg>',
  )}`,
  alt: 'Sample image',
}

/**
 * With `images` and `tables`, the editor also inserts tables and figures with
 * captions. The CMS page content and footer text fields use it this way.
 * Images are picked through `onAssetManager`, which opens the asset manager in
 * the app and here returns a sample image; without it, the image button is
 * hidden but saved images still load.
 */
export const SimpleWithImagesAndTables = meta.story({
  args: {
    images: true,
    onAssetManager: () => Promise.resolve(sampleImage),
    showHistoryButtons: true,
    tables: true,
    value: contentValue,
  },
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

const jsonAttr = (value: unknown): string =>
  JSON.stringify(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;')

const reviewer =
  'data-user="user-2" data-username="bob" data-date="1767150000000"'

const inserted = (id: string, html: string): string =>
  `<span class="insertion" data-id="${id}" ${reviewer}>${html}</span>`

const deleted = (id: string, html: string): string =>
  `<span class="deletion" data-id="${id}" ${reviewer}>${html}</span>`

const formatChanged = (
  id: string,
  before: string[],
  after: string[],
  html: string,
): string =>
  `<span class="format-change" data-id="${id}" ${reviewer} data-before="${jsonAttr(before)}" data-after="${jsonAttr(after)}">${html}</span>`

const callout = (id: string, refId: string, label: string): string =>
  `<span class="callout" id="${id}" data-citationitems="${jsonAttr([{ id: refId }])}" data-citationcallouttext="${label}">${label}</span>`

const reference = (
  id: string,
  structure: Record<string, unknown>,
  html: string,
): string =>
  `<p class="ref" id="${id}" data-valid="true" data-needs-validation="false" data-needs-review="false" data-original-text="" data-citation-number="" data-structure="${jsonAttr(structure)}" data-possible-structures="${jsonAttr({})}">${html}</p>`

const manuscriptImage = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="200"><rect width="480" height="200" fill="#dbe7df"/><rect x="60" y="60" width="60" height="110" fill="#3d6b4f"/><rect x="180" y="100" width="60" height="70" fill="#3d6b4f"/><rect x="300" y="130" width="60" height="40" fill="#3d6b4f"/><text x="240" y="36" font-family="sans-serif" font-size="18" text-anchor="middle" fill="#3d6b4f">Applications by year</text></svg>',
)}`

const manuscriptValue = [
  '<h1 class="title">Measuring enrolment in teacher training programmes</h1>',
  '<section class="frontmatter"><p class="paragraph">Ana Silva<sup>1</sup>, Ben Okafor<sup>2</sup></p><p class="paragraph"><sup>1</sup> Institute of Education, <sup>2</sup> Centre for Workforce Studies</p></section>',
  '<section class="abstractSection"><p class="paragraph">Enrolment in teacher training has fallen in most regions over the last decade. We combine national records with a survey of applicants to identify the main causes and the measures most likely to reverse the trend.</p></section>',
  '<p class="keyword-list" title="Keyword list"><span class="keyword" title="Keyword">teacher training</span>, <span class="keyword" title="Keyword">enrolment</span>, <span class="keyword" title="Keyword">workforce planning</span></p>',
  '<h2>Introduction</h2>',
  `<p class="paragraph">Enrolment in teacher training has fallen in several regions<footnote id="f1">Figures from the 2022 national census.</footnote>. This article looks at the <strong>causes</strong> and at <em>measures</em> that could reverse the trend ${callout('c1', 'ref-1', '[1]')}.</p>`,
  '<p class="paragraph">Fewer new teachers means larger classes and more pressure on the staff who remain, which in turn makes the profession less attractive to those considering it.</p>',
  '<blockquote><p class="paragraph">“I wanted to teach, but I could not afford a year without pay.”</p><p class="paragraph">Survey respondent, North region</p></blockquote>',
  '<h2>Methods</h2>',
  '<h3>Data sources</h3>',
  `<p class="paragraph">We combined national enrolment records for the last ten years with a survey of 1,200 students who had applied to a training programme but did not enrol ${callout('c2', 'ref-2', '[2]')}. Respondents came from three groups:</p>`,
  '<ul><li data-listnumber=""><p class="paragraph">recent graduates</p></li><li data-listnumber=""><p class="paragraph">career changers, split into</p><ol><li data-listnumber=""><p class="paragraph">those with a teaching-related degree</p></li><li data-listnumber=""><p class="paragraph">those without one</p></li></ol></li><li data-listnumber=""><p class="paragraph">teaching assistants</p></li></ul>',
  '<h4>Analysis</h4>',
  '<p class="paragraph">Survey responses were coded by two researchers working independently, and disagreements were settled by discussion. The analysis followed three steps:</p>',
  '<ol><li data-listnumber=""><p class="paragraph">code the free-text reasons</p></li><li data-listnumber=""><p class="paragraph">group them into themes</p></li><li data-listnumber=""><p class="paragraph">compare themes across regions</p></li></ol>',
  '<p class="paragraph">Agreement between the coders was measured with Cohen\'s kappa, <math-inline class="math-node">\\kappa = \\frac{p_o - p_e}{1 - p_e}</math-inline>, and the change in enrolment for each region as</p>',
  '<math-display class="math-node">\\Delta = \\frac{E_{2023} - E_{2013}}{E_{2013}} \\times 100</math-display>',
  '<h2>Results</h2>',
  '<table><caption><p class="paragraph">Change in enrolment by region, 2013 to 2023</p></caption><tbody><tr><th><p class="paragraph">Region</p></th><th><p class="paragraph">Change</p></th></tr><tr><td><p class="paragraph">North</p></td><td><p class="paragraph">-12%</p></td></tr><tr><td><p class="paragraph">South</p></td><td><p class="paragraph">-4%</p></td></tr></tbody></table>',
  '<p class="paragraph">The steepest fall was in the North, where applicants most often named the cost of living during training as the reason they did not enrol.</p>',
  `<figure><img src="${manuscriptImage}" alt="Bar chart of applications by year" data-id="fig-1"><figcaption id="" class="">Applications to training programmes fell in each of the last three years.</figcaption></figure>`,
  '<p class="paragraph">Other formatting used in manuscripts: <u>underlined</u>, <span class="small-caps">small caps</span>, <span class="strikethrough">struck through</span>, CO<sub>2</sub>, 10<sup>3</sup>, <code>inline code</code>, a <a href="https://example.com">link</a>, a DOI <a class="doi" href="https://doi.org/10.1234/example" title="DOI">10.1234/example</a> and a <span class="glossary-term" title="Glossary term">placement</span>.</p>',
  '<h2>Discussion</h2>',
  `<p class="paragraph">Paid placements and help with housing were the measures applicants said would most likely have changed their decision. Both have been tried at small scale, with promising early results${inserted('tc-1', ' in two regions')}${deleted('tc-2', ' everywhere')}. They are ${formatChanged('tc-3', [], ['strong'], '<strong>not expensive</strong>')} compared with the cost of recruiting from abroad.</p>`,
  '<h5>Limitations</h5>',
  '<p class="paragraph">The survey only reached applicants who started an application.</p>',
  '<h6>Future work</h6>',
  '<p class="paragraph">Read the <a href="https://example.com">full dataset</a> for details.</p>',
  '<section class="acknowledgementsSection"><p class="paragraph">We thank the regional offices for sharing their records.</p></section>',
  '<p class="fundingstatement" title="Funding Statement">This work was funded by a national research grant.</p>',
  '<p class="fundingsource" title="Funding Source">National Education Research Council</p>',
  '<p class="awardid" title="Award ID">NERC-2024-117</p>',
  '<section class="glossary"><p class="paragraph"><span class="glossary-term" title="Glossary term">Placement</span>: a period of supervised teaching in a school during training.</p></section>',
  '<section class="appendix"><p class="paragraph">The survey questions are listed in the appendix.</p></section>',
  `<section class="reflist">${reference(
    'ref-1',
    {
      author: [{ family: 'Okafor', given: 'B.' }],
      title: 'Teacher supply in decline',
      issued: { 'date-parts': [[2021]] },
      formattedCitation:
        'Okafor B. Teacher supply in decline. Educ Rev. 2021;14(2):33–48.',
    },
    '<span class="mixed-citation" title="Mixed Citation"><span class="author-name" title="Author Name">Okafor B.</span> <span class="article-title" title="Article Title">Teacher supply in decline</span>. <span class="journal-title" title="Journal Title">Educ Rev</span>. <span class="year" title="Year">2021</span>;<span class="volume" title="Volume">14</span>(<span class="issue" title="Issue">2</span>):<span class="first-page" title="First Page">33</span>–<span class="last-page" title="Last Page">48</span>. <a class="doi" href="https://doi.org/10.1234/er.2021.14" title="DOI">10.1234/er.2021.14</a></span>',
  )}${reference(
    'ref-2',
    {
      author: [{ family: 'Silva', given: 'A.' }],
      title: 'Why applicants do not enrol',
      issued: { 'date-parts': [[2023]] },
      formattedCitation:
        'Silva A. Why applicants do not enrol. J Teach Educ. 2023;9(1):5–19.',
    },
    '<span class="citation-label" title="Citation Label">Silva 2023</span> <span class="author-group" title="Author Group">Silva A.</span> Why applicants do not enrol. J Teach Educ. 2023;9(1):5–19.',
  )}</section>`,
].join('')

const manuscriptDoc = parse(
  buildSchema(manuscriptFeatureSet()),
  manuscriptValue,
)

const rangeOf = (doc: Node, phrase: string): { from: number; to: number } => {
  let range = { from: 0, to: 0 }

  doc.descendants((node, pos) => {
    const index = node.isText ? (node.text ?? '').indexOf(phrase) : -1
    if (index >= 0)
      range = { from: pos + index, to: pos + index + phrase.length }
    return range.to === 0
  })

  return range
}

const minutesAgo = (minutes: number): number => Date.now() - minutes * 60000

const bob = { displayName: 'bob', userId: 'user-2' }
const alice = { displayName: 'alice', userId: 'user-1' }

const storyComment = (
  id: string,
  phrase: string,
  conversation: Comment['data']['conversation'],
): Comment => {
  const { from, to } = rangeOf(manuscriptDoc, phrase)

  return {
    id,
    from,
    to,
    data: {
      type: 'comment',
      pmFrom: from,
      pmTo: to,
      conversation,
      title: '',
      group: 'main',
      viewId: 'main',
    },
  }
}

const storyComments: Comment[] = [
  storyComment('comment-1', 'less attractive to those considering it', [
    {
      ...bob,
      content: "Is there a source for this, or is it the authors' view?",
      timestamp: minutesAgo(180),
    },
    {
      ...alice,
      content: 'It comes from the 2021 workforce report. I will cite it.',
      timestamp: minutesAgo(150),
    },
  ]),
  storyComment('comment-2', 'a survey of 1,200 students', [
    {
      ...bob,
      content: 'What was the response rate?',
      timestamp: minutesAgo(120),
    },
  ]),
  storyComment('comment-3', 'the cost of living during training', [
    {
      ...alice,
      content: 'Could we add the share of applicants who gave this reason?',
      timestamp: minutesAgo(45),
    },
    {
      ...bob,
      content: 'Agreed, a number would make this much stronger.',
      timestamp: minutesAgo(30),
    },
  ]),
  storyComment('comment-4', 'with promising early results', [
    {
      ...bob,
      content: 'Too strong without a reference.',
      timestamp: minutesAgo(10),
    },
  ]),
]

const storyUser = {
  id: 'user-1',
  username: 'alice',
  groupRoles: [],
}

/**
 * `ManuscriptWaxEditor` edits manuscripts: the full schema with notes,
 * tables, images, math, track changes, comments and citations. On its own it
 * shows the text with the toolbar, notes and word count. Citations are
 * read-only unless `citationTools` are passed.
 */
export const Manuscript = meta.story({
  render: (): ReactElement => (
    <ManuscriptWaxEditor user={storyUser} value={manuscriptValue} />
  ),
  parameters: { layout: 'fullscreen' },
})

/**
 * With `readonly`, as on the manuscript page and production versions.
 */
export const ManuscriptReadOnly = meta.story({
  render: (): ReactElement => (
    <ManuscriptWaxEditor readonly user={storyUser} value={manuscriptValue} />
  ),
  parameters: { layout: 'fullscreen' },
})

const TallFrame = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 900px;
`

const FillingManuscriptEditor = styled(ManuscriptWaxEditor)`
  flex: 1;
`

const mockSave = (): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, 700)
  })

const ManuscriptWithSuggesting = ({
  jatsSideMenu = false,
}: {
  jatsSideMenu?: boolean
}): ReactElement => {
  const [suggesting, setSuggesting] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const sourceAutosave = useAutosave(mockSave)
  const commentsAutosave = useAutosave(mockSave)

  return (
    <TallFrame>
      <FillingManuscriptEditor
        citationTools={jatsSideMenu ? {} : undefined}
        commentsOpen={commentsOpen}
        getComments={commentsAutosave.save}
        jatsSideMenu={jatsSideMenu}
        onCommentsToggle={(): void => setCommentsOpen(open => !open)}
        onSuggestingChange={setSuggesting}
        saveSource={sourceAutosave.save}
        saveStatus={combineAutosave(sourceAutosave, commentsAutosave)}
        setComments={(): Comment[] => storyComments}
        suggesting={suggesting}
        useComments
        user={storyUser}
        value={manuscriptValue}
      />
    </TallFrame>
  )
}

/**
 * With `useComments`, the comments column sits next to the text, and with
 * `onSuggestingChange` the toolbar can switch track changes on. The decision
 * page uses it this way.
 *
 * The column's open state belongs to the page, as with the chat panel: it
 * passes `commentsOpen` and `onCommentsToggle`. The pages keep it with
 * `useStoredToggle`, so it is remembered in local storage.
 *
 * The pages save through `useAutosave` and pass its status as `saveStatus`,
 * shown in the toolbar, left of the editing mode. Here the save is faked and
 * takes 0.7 seconds.
 */
export const ManuscriptWithComments = meta.story({
  render: (): ReactElement => <ManuscriptWithSuggesting />,
  parameters: { layout: 'fullscreen' },
})

/**
 * The production page adds `jatsSideMenu` and `citationTools` (here empty, so
 * nothing is looked up).
 */
export const Production = meta.story({
  render: (): ReactElement => <ManuscriptWithSuggesting jatsSideMenu />,
  parameters: { layout: 'fullscreen' },
})
