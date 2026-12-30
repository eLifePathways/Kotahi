import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { debounce } from 'lodash'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import { Comment as CommentIcon, ExpandMenu } from '../../base/Icons'
import PanelExpandButton from '../../shared/PanelExpandButton'
import SlidingPanel from '../../shared/SlidingPanel'
import {
  WaxProvider,
  WaxSurface,
  useWax,
  type FeatureSet,
  type SchemaOrder,
} from '../editor'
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
import comments, {
  getActiveComment,
  getComments,
  type Comment,
} from '../features/comments'
import emphasis from '../features/emphasis'
import findAndReplace from '../features/findAndReplace'
import headings from '../features/headings'
import images, { type AssetFile } from '../features/images'
import jatsTags, { jatsLabels, type JatsLabels } from '../features/jatsTags'
import link from '../features/link'
import lists from '../features/lists'
import mathFeature from '../features/math'
import notes, { findNotes } from '../features/notes'
import smallCaps from '../features/smallCaps'
import strikethrough from '../features/strikethrough'
import strong from '../features/strong'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import tables from '../features/tables'
import title from '../features/title'
import trackChanges, {
  findTrackedChanges,
  type TrackChangesConfig,
} from '../features/trackChanges'
import underline from '../features/underline'
import yjs, { type YjsOptions } from '../features/yjs'
import {
  ChangeNavigator,
  CommentsPanel,
  JatsSideMenu,
  NotesPanel,
  ShowChangesSwitch,
  WordCount,
} from '../ui'
import { askAiConfig, type AiConfig } from './shared/ai'
import { FullToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'
import { toWaxUser, type KotahiUser } from './shared/user'
import useYjsOptions, { yjsKey, type YjsProps } from './shared/yjs'

// #region features
const manuscriptOrder: SchemaOrder = {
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

export type ManuscriptFeatureOptions = {
  ai?: AiConfig
  citation?: CitationConfig
  commentsVisible?: boolean
  initialComments?: Comment[]
  jatsLabels?: JatsLabels
  math?: boolean
  onCommentsChange?: (comments: Comment[]) => void
  trackChanges?: TrackChangesConfig
  yjs?: YjsOptions
}

export const manuscriptFeatureSet = ({
  ai,
  citation: citationConfig,
  commentsVisible,
  initialComments,
  jatsLabels: labels,
  math: withMath = true,
  onCommentsChange,
  trackChanges: trackChangesConfig,
  yjs: yjsOptions,
}: ManuscriptFeatureOptions = {}): FeatureSet => ({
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
    jatsTags({ labels }),
    citation(citationConfig),
    ...(yjsOptions ? [yjs(yjsOptions)] : []),
  ],
  schemaOrder: manuscriptOrder,
})
// #endregion features

// #region styled
const Wrapper = styled.div`
  background: ${th('colorBackground')};
  display: flex;
  flex-direction: column;
  min-height: 100%;
`

const Menu = styled.div`
  background: ${th('colorBackground')};
  border-bottom: 1px solid ${th('color.gray90')};
  padding: ${grid(1)} ${grid(2)};
  position: sticky;
  top: 0;
  z-index: 5;
`

const Body = styled.div`
  display: flex;
  flex: 1;
`

const SideMenu = styled.div`
  border-right: 1px solid ${th('color.gray90')};
  flex-shrink: 0;
  width: ${grid(50)};
`

const Main = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
`

const Columns = styled.div`
  border-bottom: 1px solid ${th('color.gray90')};
  display: flex;
  position: relative;
  flex: 1;
`

const TextColumn = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
`

const Surface = styled(WaxSurface)`
  flex: 1;

  & > [contenteditable] {
    border: none;
    border-radius: 0;
    height: auto;
    min-height: 100%;
    overflow: visible;
    padding: ${grid(6)};
  }
`

const commentsWidth = '26em'

const CommentsSlider = styled(SlidingPanel)`
  && {
    border-left-color: ${th('color.gray90')};
  }
`

const CommentsHeader = styled.div`
  display: flex;
  justify-content: flex-end;
  padding: ${grid(2)} ${grid(2)} 0;
`

const HideCommentsButton = styled.button`
  color: ${th('colorText')};

  > span[role='img'] {
    font-size: calc(${th('fontSizeBase')} * 1.4);
    transform: rotate(90deg);
  }
`

const CommentsBody = styled.div`
  padding: ${grid(2)};
`

const ShowCommentsButton = styled(PanelExpandButton)`
  position: absolute;
  right: ${grid(4)};
  top: ${grid(4)};
  z-index: 1;
`

const ChangesRow = styled.div`
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: ${grid(4)};
  justify-content: center;
`

const NotesArea = styled.div`
  padding: ${grid(4)} ${grid(6)};
`

const Footer = styled.div`
  display: flex;
  justify-content: flex-end;
  padding: ${grid(1)} ${grid(2)};
`
// #endregion styled

const Notes = (): ReactNode => {
  const { doc } = useWax().state
  const count = useMemo(() => findNotes(doc).length, [doc])
  if (!count) return null

  return (
    <NotesArea>
      <NotesPanel />
    </NotesArea>
  )
}

type CommentsProps = {
  canReply: boolean
  user: { userId: string; displayName: string }
}

const Comments = ({ canReply, user }: CommentsProps): ReactNode => {
  const { state } = useWax()
  const [isOpen, setIsOpen] = useState(true)
  const activeId = getActiveComment(state)?.id
  const count = getComments(state).length

  const [shownActiveId, setShownActiveId] = useState(activeId)

  if (activeId !== shownActiveId) {
    setShownActiveId(activeId)
    if (activeId) setIsOpen(true)
  }

  return (
    <>
      <CommentsSlider isOpen={isOpen} width={commentsWidth}>
        <CommentsHeader>
          <HideCommentsButton
            aria-label="Hide comments"
            onClick={(): void => setIsOpen(false)}
            title="Hide comments"
          >
            <ExpandMenu aria-hidden />
          </HideCommentsButton>
        </CommentsHeader>
        <CommentsBody>
          <CommentsPanel canReply={canReply} user={user} />
        </CommentsBody>
      </CommentsSlider>
      <ShowCommentsButton
        count={count}
        data-testid="expand-comments"
        icon={<CommentIcon aria-hidden />}
        isOpen={isOpen}
        label="Show comments"
        onClick={(): void => setIsOpen(true)}
      />
    </>
  )
}

type TopBarProps = {
  readonly: boolean
  suggesting: boolean
  toolbar: ReactNode
}

const TopBar = ({ readonly, suggesting, toolbar }: TopBarProps): ReactNode => {
  const { doc } = useWax().state
  const hasChanges = useMemo(() => findTrackedChanges(doc).length > 0, [doc])
  const showChanges = suggesting || hasChanges

  if (readonly && !showChanges) return null

  return (
    <Menu className="waxmenu">
      {!readonly && toolbar}
      {showChanges && (
        <ChangesRow>
          <ShowChangesSwitch />
          <ChangeNavigator />
        </ChangesRow>
      )}
    </Menu>
  )
}

type ActiveViewDomProps = { onChange?: (html: string) => void }

const ActiveViewDom = ({ onChange }: ActiveViewDomProps): ReactNode => {
  const { view, state } = useWax()

  useEffect(() => {
    if (onChange && view?.dom?.outerHTML) onChange(view.dom.outerHTML)
  }, [onChange, view, state])

  return null
}

export type CitationTools = {
  findReference?: FindReference
  formatCallouts?: FormatCallouts
  formatReference?: FormatReference
  getDataFromDatacite?: boolean
  parseReference?: ParseReference
}

export type ManuscriptWaxEditorProps = YjsProps & {
  aiConfig?: AiConfig
  canReplyToComments?: boolean
  className?: string
  onAssetManager?: (
    manuscriptId?: string,
  ) => Promise<AssetFile | AssetFile[] | null>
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
  user?: KotahiUser
  manuscriptId?: string
  getActiveViewDom?: (html: string) => void
  citationStyleName?: string
  citationTools?: CitationTools
  isAuthorProofingVersion?: boolean
  jatsSideMenu?: boolean
  suggesting?: boolean
  onSuggestingChange?: (suggesting: boolean) => void
}

const ManuscriptWaxEditor = ({
  aiConfig,
  canReplyToComments = true,
  className,
  onAssetManager,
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
  user,
  manuscriptId,
  getActiveViewDom,
  citationStyleName,
  citationTools,
  isAuthorProofingVersion = false,
  jatsSideMenu = false,
  suggesting = false,
  onSuggestingChange,
  wsProvider,
  ydoc,
  name,
}: ManuscriptWaxEditorProps): ReactNode => {
  const { t } = useTranslation()
  const latest = useLatest({ saveSource, getComments, ydoc })
  const [initialComments] = useState(() => setComments?.() ?? [])

  const yjsOptions = useYjsOptions({ wsProvider, ydoc, name })
  const waxUser = toWaxUser(user)
  const { userId, username } = waxUser
  const trackingOn = isAuthorProofingVersion || suggesting
  const withCitationTools = !!citationTools

  const {
    findReference,
    formatCallouts,
    formatReference,
    getDataFromDatacite,
    parseReference,
  } = citationTools ?? {}

  const labels = useMemo(
    () =>
      Object.fromEntries(
        jatsLabels.map(label => [label, t(`waxEditor.${label}`)]),
      ),
    [t],
  )

  const featureSet = useMemo(
    () =>
      manuscriptFeatureSet({
        initialComments,
        onCommentsChange: (comments): void =>
          latest.current?.getComments?.(comments),
        commentsVisible: useComments,
        trackChanges: { enabled: trackingOn, user: { userId, username } },
        math,
        ai: isAuthorProofingVersion ? undefined : aiConfig,
        citation: withCitationTools
          ? {
              findReference,
              formatCallouts: isAuthorProofingVersion
                ? undefined
                : formatCallouts,
              formatReference,
              getDataFromDatacite,
              parseReference,
              styleName: citationStyleName,
            }
          : { readOnly: true, styleName: citationStyleName },
        jatsLabels: labels,
        yjs: yjsOptions,
      }),
    [
      initialComments,
      labels,
      latest,
      yjsOptions,
      useComments,
      trackingOn,
      userId,
      username,
      math,
      isAuthorProofingVersion,
      aiConfig,
      withCitationTools,
      findReference,
      formatCallouts,
      formatReference,
      getDataFromDatacite,
      parseReference,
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
    <Wrapper className={className}>
      <WaxProvider
        featureSet={featureSet}
        key={yjsKey({ wsProvider, ydoc, name })}
        onChange={ydoc ? undefined : save}
        placeholder={placeholder}
        value={ydoc ? '' : value}
      >
        <ActiveViewDom onChange={getActiveViewDom} />

        <TopBar readonly={readonly} suggesting={trackingOn} toolbar={toolbar} />

        <Body>
          {jatsSideMenu && (
            <SideMenu>
              <JatsSideMenu />
            </SideMenu>
          )}

          <Main>
            <Columns>
              <TextColumn>
                <Surface invalid={invalid} readonly={readonly} />
                <Notes />
              </TextColumn>
              {useComments && (
                <Comments
                  canReply={canReplyToComments}
                  user={{
                    userId: waxUser.userId,
                    displayName: waxUser.username,
                  }}
                />
              )}
            </Columns>

            <Footer>
              <WordCount />
            </Footer>
          </Main>
        </Body>
      </WaxProvider>
    </Wrapper>
  )
}

export default ManuscriptWaxEditor
