import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { debounce } from 'lodash'

import {
  WaxProvider,
  useWax,
  type FeatureSet,
  type SchemaOrder,
} from '../editor'
import askAi from '../features/askAi'
import blockQuote from '../features/blockQuote'
import citation from '../features/citation'
import code from '../features/code'
import comments, { type Comment } from '../features/comments'
import emphasis from '../features/emphasis'
import findAndReplace from '../features/findAndReplace'
import headings from '../features/headings'
import images, { type AssetFile } from '../features/images'
import jatsTags from '../features/jatsTags'
import link from '../features/link'
import lists from '../features/lists'
import mathFeature from '../features/math'
import notes from '../features/notes'
import smallCaps from '../features/smallCaps'
import strikethrough from '../features/strikethrough'
import strong from '../features/strong'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import tables from '../features/tables'
import title from '../features/title'
import trackChanges, { type TrackChangesConfig } from '../features/trackChanges'
import underline from '../features/underline'
import yjs, { type YjsOptions } from '../features/yjs'
import { askAiConfig, type AiConfig } from './shared/ai'
import { FullLayout, ProductionLayout } from './shared/ManuscriptLayout'
import { FullToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'
import { toWaxUser, type KotahiUser } from './shared/user'
import useYjsOptions, { yjsKey, type YjsProps } from './shared/yjs'

const fullOrder: SchemaOrder = {
  nodes: [
    'doc',
    'text',
    'hard_break',
    'paragraph',
    'figure',
    'figcaption',
    'image',
    'blockquote',
    'math_display',
    'math_inline',
    'footnote',
    'table',
    'table_caption',
    'table_body',
    'table_row',
    'table_cell',
    'table_header',
    'refList',
    'appendix',
    'frontMatter',
    'awardId',
    'fundingSource',
    'fundingStatement',
    'abstractSection',
    'acknowledgementsSection',
    'keywordList',
    'glossarySection',
    'list_item',
    'bulletlist',
    'orderedlist',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
    'title',
    'reference',
    'callout',
  ],
  marks: [
    'code',
    'strong',
    'em',
    'subscript',
    'superscript',
    'strikethrough',
    'underline',
    'mixedCitationSpan',
    'articleTitle',
    'journalTitle',
    'authorGroup',
    'authorName',
    'citationLabel',
    'volume',
    'issue',
    'year',
    'firstPage',
    'lastPage',
    'doi',
    'keyword',
    'glossaryTerm',
    'smallcaps',
    'link',
    'format_change',
    'insertion',
    'deletion',
    'comment',
  ],
}

type FullFeatureOptions = {
  initialComments?: Comment[]
  onCommentsChange?: (comments: Comment[]) => void
  commentsVisible?: boolean
  trackChanges?: TrackChangesConfig
  math?: boolean
  ai?: AiConfig
  citationStyleName?: string
  yjs?: YjsOptions
}

export const fullFeatureSet = ({
  initialComments,
  onCommentsChange,
  commentsVisible,
  trackChanges: trackChangesConfig,
  math: withMath = true,
  ai,
  citationStyleName,
  yjs: yjsOptions,
}: FullFeatureOptions = {}): FeatureSet => ({
  features: [
    askAi(askAiConfig(ai)),
    findAndReplace,
    images,
    code,
    strong,
    emphasis,
    subscript,
    superscript,
    strikethrough,
    underline,
    smallCaps,
    link,
    blockQuote,
    lists,
    ...(withMath ? [mathFeature] : []),
    notes,
    tables,
    headings,
    title,
    trackChanges(trackChangesConfig),
    comments({
      showTitle: true,
      initialComments,
      onChange: onCommentsChange,
      visible: commentsVisible,
    }),
    jatsTags,
    citation({ readOnly: true, styleName: citationStyleName }),
    ...(yjsOptions ? [yjs(yjsOptions)] : []),
  ],
  schemaOrder: fullOrder,
})

type ActiveViewDomProps = { onChange?: (html: string) => void }

const ActiveViewDom = ({ onChange }: ActiveViewDomProps): ReactNode => {
  const { view, state } = useWax()

  useEffect(() => {
    if (onChange && view?.dom?.outerHTML) onChange(view.dom.outerHTML)
  }, [onChange, view, state])

  return null
}

export type FullWaxEditorProps = YjsProps & {
  aiConfig?: AiConfig
  onAssetManager?: (
    manuscriptId?: string,
  ) => Promise<AssetFile | AssetFile[] | null>
  commentsToolPosition?: CSSProperties['position']
  hideNotes?: boolean
  hideImages?: boolean
  math?: boolean
  value?: string
  invalid?: boolean
  readonly?: boolean
  saveSource?: (html: string) => void
  getComments?: (comments: Comment[]) => void
  setComments?: () => Comment[]
  placeholder?: string
  useComments?: boolean
  authorComments?: boolean
  user?: KotahiUser
  manuscriptId?: string
  getActiveViewDom?: (html: string) => void
  citationStyleName?: string
  suggesting?: boolean
  onSuggestingChange?: (suggesting: boolean) => void
}

const FullWaxEditor = ({
  aiConfig,
  onAssetManager,
  commentsToolPosition,
  hideNotes = false,
  hideImages = false,
  math = true,
  value = '',
  invalid = false,
  readonly = false,
  saveSource,
  getComments,
  setComments,
  placeholder = '',
  useComments = false,
  authorComments = false,
  user,
  manuscriptId,
  getActiveViewDom,
  citationStyleName,
  suggesting = false,
  onSuggestingChange,
  wsProvider,
  ydoc,
  name,
}: FullWaxEditorProps): ReactNode => {
  const latest = useLatest({ saveSource, getComments, ydoc })
  const [initialComments] = useState(() => setComments?.() ?? [])

  const yjsOptions = useYjsOptions({ wsProvider, ydoc, name })
  const waxUser = toWaxUser(user)
  const { userId, username } = waxUser

  const featureSet = useMemo(
    () =>
      fullFeatureSet({
        initialComments,
        onCommentsChange: (comments): void =>
          latest.current?.getComments?.(comments),
        commentsVisible: useComments,
        trackChanges: { enabled: suggesting, user: { userId, username } },
        math,
        ai: aiConfig,
        citationStyleName,
        yjs: yjsOptions,
      }),
    [
      initialComments,
      latest,
      yjsOptions,
      useComments,
      suggesting,
      userId,
      username,
      math,
      aiConfig,
      citationStyleName,
    ],
  )

  const save = useMemo(
    () =>
      debounce((html: string) => {
        if (!latest.current?.ydoc) latest.current?.saveSource?.(html)
      }, 500),
    [latest],
  )

  useEffect(() => {
    const flush = (): void => {
      save.flush()
    }

    window.addEventListener('pagehide', flush)

    return (): void => {
      window.removeEventListener('pagehide', flush)
      save.flush()
    }
  }, [save])

  const toolbar = (
    <FullToolbar
      images={
        hideImages || !onAssetManager
          ? undefined
          : {
              pickFromAssets: (): Promise<AssetFile | AssetFile[] | null> =>
                onAssetManager(manuscriptId),
            }
      }
      notes={!hideNotes}
      tracking={
        onSuggestingChange
          ? { suggesting, onChange: onSuggestingChange }
          : undefined
      }
    />
  )

  return (
    <div>
      <WaxProvider
        featureSet={featureSet}
        key={yjsKey({ wsProvider, ydoc, name })}
        onChange={ydoc ? undefined : save}
        placeholder={placeholder}
        value={ydoc ? '' : value}
      >
        <ActiveViewDom onChange={getActiveViewDom} />
        {useComments ? (
          <ProductionLayout
            comments={{
              user: {
                userId: waxUser.userId,
                displayName: waxUser.username,
                username: waxUser.username,
              },
              hideTools: authorComments,
              toolsPosition: commentsToolPosition,
            }}
            invalid={invalid}
            readonly={readonly}
            toolbar={toolbar}
          />
        ) : (
          <FullLayout invalid={invalid} readonly={readonly} toolbar={toolbar} />
        )}
      </WaxProvider>
    </div>
  )
}

export default FullWaxEditor
