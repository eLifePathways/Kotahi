import { useMemo, useState, type ReactNode } from 'react'

import { WaxProvider, type FeatureSet, type SchemaOrder } from '../editor'
import askAi from '../features/askAi'
import blockQuote from '../features/blockQuote'
import citation, {
  type CitationConfig,
  type FindReference,
  type FormatCallouts,
  type FormatReference,
  type ParseReference,
} from '../features/citation'
import code from '../features/code'
import comments, { type Comment } from '../features/comments'
import emphasis from '../features/emphasis'
import findAndReplace from '../features/findAndReplace'
import headings from '../features/headings'
import images, { type AssetFile } from '../features/images'
import jatsTags from '../features/jatsTags'
import link from '../features/link'
import lists from '../features/lists'
import math from '../features/math'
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
import { JatsSideMenu } from '../ui'
import { askAiConfig, type AiConfig } from './shared/ai'
import { ProductionLayout } from './shared/ManuscriptLayout'
import { FullToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'
import { toWaxUser, type KotahiUser } from './shared/user'
import useYjsOptions, { yjsKey, type YjsProps } from './shared/yjs'

const productionOrder: SchemaOrder = {
  nodes: [
    'doc',
    'text',
    'hard_break',
    'paragraph',
    'figure',
    'figcaption',
    'image',
    'blockquote',
    'footnote',
    'math_display',
    'math_inline',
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
    'comment',
    'link',
    'format_change',
    'insertion',
    'deletion',
  ],
}

type ProductionFeatureOptions = CitationConfig & {
  initialComments?: Comment[]
  onCommentsChange?: (comments: Comment[]) => void
  commentsVisible?: boolean
  trackChanges?: TrackChangesConfig
  ai?: AiConfig
  yjs?: YjsOptions
}

export const productionFeatureSet = ({
  initialComments,
  onCommentsChange,
  commentsVisible,
  trackChanges: trackChangesConfig,
  ai,
  yjs: yjsOptions,
  ...citationConfig
}: ProductionFeatureOptions = {}): FeatureSet => ({
  features: [
    askAi(askAiConfig(ai)),
    images,
    code,
    strong,
    emphasis,
    subscript,
    superscript,
    strikethrough,
    underline,
    smallCaps,
    blockQuote,
    lists,
    headings,
    title,
    notes,
    comments({
      showTitle: true,
      initialComments,
      onChange: onCommentsChange,
      visible: commentsVisible,
    }),
    link,
    trackChanges(trackChangesConfig),
    math,
    findAndReplace,
    tables,
    jatsTags,
    citation(citationConfig),
    ...(yjsOptions ? [yjs(yjsOptions)] : []),
  ],
  schemaOrder: productionOrder,
})

export type ProductionWaxEditorProps = YjsProps & {
  aiConfig?: AiConfig
  updateAnystyle?: ParseReference
  updateCrossRef?: FindReference
  updateCiteProc?: FormatReference
  updateCallout?: FormatCallouts
  value?: string
  readonly?: boolean
  saveSource?: ((html: string) => void) | null
  getComments?: (comments: Comment[]) => void
  setComments?: () => Comment[]
  placeholder?: string
  useComments?: boolean
  user?: KotahiUser
  manuscriptId?: string
  onAssetManager?: (
    manuscriptId?: string,
  ) => Promise<AssetFile | AssetFile[] | null>
  isAuthorProofingVersion?: boolean
  getDataFromDatacite?: boolean
  citationStyleName?: string
  suggesting?: boolean
  onSuggestingChange?: (suggesting: boolean) => void
}

const ProductionWaxEditor = ({
  aiConfig,
  updateAnystyle,
  updateCrossRef,
  updateCiteProc,
  updateCallout,
  value = '',
  readonly = false,
  saveSource,
  getComments,
  setComments,
  placeholder = '',
  useComments = true,
  user,
  manuscriptId,
  onAssetManager,
  isAuthorProofingVersion = false,
  getDataFromDatacite = false,
  citationStyleName,
  suggesting = false,
  onSuggestingChange,
  wsProvider,
  ydoc,
  name,
}: ProductionWaxEditorProps): ReactNode => {
  const latest = useLatest({ getComments })
  const [initialComments] = useState(() => setComments?.() ?? [])
  const yjsOptions = useYjsOptions({ wsProvider, ydoc, name })
  const waxUser = toWaxUser(user)
  const { userId, username } = waxUser
  const trackingOn = isAuthorProofingVersion || suggesting

  const featureSet = useMemo(
    () =>
      productionFeatureSet({
        initialComments,
        onCommentsChange: (comments): void =>
          latest.current?.getComments?.(comments),
        commentsVisible: useComments,
        trackChanges: { enabled: trackingOn, user: { userId, username } },
        ai: isAuthorProofingVersion ? undefined : aiConfig,
        formatCallouts: isAuthorProofingVersion ? undefined : updateCallout,
        formatReference: updateCiteProc,
        parseReference: updateAnystyle,
        findReference: updateCrossRef,
        getDataFromDatacite,
        styleName: citationStyleName,
        yjs: yjsOptions,
      }),
    [
      initialComments,
      latest,
      yjsOptions,
      useComments,
      trackingOn,
      userId,
      username,
      isAuthorProofingVersion,
      aiConfig,
      updateCallout,
      updateCiteProc,
      updateAnystyle,
      updateCrossRef,
      getDataFromDatacite,
      citationStyleName,
    ],
  )

  const toolbar = (
    <FullToolbar
      images={
        onAssetManager
          ? {
              pickFromAssets: (): Promise<AssetFile | AssetFile[] | null> =>
                onAssetManager(manuscriptId),
            }
          : undefined
      }
      tracking={
        onSuggestingChange
          ? {
              suggesting: trackingOn,
              onChange: onSuggestingChange,
              locked: isAuthorProofingVersion,
            }
          : undefined
      }
    />
  )

  return (
    <div>
      <WaxProvider
        featureSet={featureSet}
        key={yjsKey({ wsProvider, ydoc, name })}
        onChange={saveSource ?? undefined}
        placeholder={placeholder}
        value={value}
      >
        <ProductionLayout
          comments={
            useComments
              ? {
                  user: {
                    userId: waxUser.userId,
                    displayName: waxUser.username,
                    username: waxUser.username,
                  },
                }
              : undefined
          }
          readonly={readonly}
          sideMenu={<JatsSideMenu />}
          toolbar={toolbar}
        />
      </WaxProvider>
    </div>
  )
}

export default ProductionWaxEditor
