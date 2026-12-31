import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styled, { css, type RuleSet } from 'styled-components'
import { grid, th } from '@coko/client'

import '../fonts/stix.css'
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
import comments, { type Comment } from '../features/comments'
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
  SaveStatus,
  ShowCommentsButton,
  WordCount,
  type SaveState,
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
  commentsEnabled?: boolean
  commentsOpen?: boolean
  initialComments?: Comment[]
  jatsLabels?: JatsLabels
  math?: boolean
  onCommentsChange?: (comments: Comment[]) => void
  onCommentsOpen?: () => void
  trackChanges?: TrackChangesConfig
  yjs?: YjsOptions
}

export const manuscriptFeatureSet = ({
  ai,
  citation: citationConfig,
  commentsEnabled,
  commentsOpen,
  initialComments,
  jatsLabels: labels,
  math: withMath = true,
  onCommentsChange,
  onCommentsOpen,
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
      enabled: commentsEnabled,
      open: commentsOpen,
      onChange: onCommentsChange,
      onOpen: onCommentsOpen,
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

const documentTypography = css`
  font-family: ${th('fontManuscript')};
  font-size: calc(${th('fontSizeBase')} * 1.125);

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    font-weight: 600;
    line-height: 1.25;
    margin: 1.5em 0 0.5em;
  }

  h1 {
    font-size: calc(${th('fontSizeBase')} * 2);
  }

  h2 {
    font-size: calc(${th('fontSizeBase')} * 1.5);
  }

  h3 {
    font-size: calc(${th('fontSizeBase')} * 1.3);
  }

  h4 {
    font-size: calc(${th('fontSizeBase')} * 1.15);
  }

  h5,
  h6 {
    font-size: calc(${th('fontSizeBase')} * 1.125);
  }

  [contenteditable] > :first-child {
    margin-top: 0;
  }
`

const TextColumn = styled.div<{ $interfaceFont: boolean }>`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  ${(props): RuleSet | string =>
    props.$interfaceFont
      ? css`
          font-family: ${th('fontInterface')};
        `
      : documentTypography}
`

const lineLength = '80ch'

const measure = css`
  box-sizing: content-box;
  margin-left: auto;
  margin-right: auto;
  max-width: ${lineLength};
`

const Surface = styled(WaxSurface)<{ $measure: boolean }>`
  flex: 1;

  & > [contenteditable] {
    border: none;
    border-radius: 0;
    height: auto;
    min-height: 100%;
    outline: none;
    overflow: visible;
    padding: ${grid(6)};
  }

  & > [contenteditable]:focus-visible {
    outline: none;
  }

  ${(props): RuleSet | false =>
    props.$measure &&
    css`
      & > [contenteditable] {
        ${measure}
      }
    `}
`

const FloatingShowCommentsButton = styled(ShowCommentsButton)`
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

const NotesArea = styled.div<{ $measure: boolean }>`
  padding: ${grid(4)} ${grid(6)};

  ${(props): RuleSet | false =>
    props.$measure &&
    css`
      align-self: center;
      box-sizing: border-box;
      max-width: calc(${lineLength} + 2 * ${grid(6)});
      width: 100%;
    `}
`

const Footer = styled.div`
  display: flex;
  justify-content: flex-end;
  padding: ${grid(1)} ${grid(2)};
`
// #endregion styled

const Notes = ({ measured }: { measured: boolean }): ReactNode => {
  const { doc } = useWax().state
  const count = useMemo(() => findNotes(doc).length, [doc])
  if (!count) return null

  return (
    <NotesArea $measure={measured}>
      <NotesPanel />
    </NotesArea>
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
  commentsOpen?: boolean
  onCommentsToggle?: () => void
  onAssetManager?: (
    manuscriptId?: string,
  ) => Promise<AssetFile | AssetFile[] | null>
  hideNotes?: boolean
  hideImages?: boolean
  interfaceFont?: boolean
  math?: boolean
  value?: string
  invalid?: boolean
  readonly?: boolean
  saveSource?: (html: string) => void
  saveStatus?: { status: SaveState; savedAt?: Date; retry: () => void }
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
  commentsOpen = true,
  onCommentsToggle,
  onAssetManager,
  hideNotes = false,
  hideImages = false,
  interfaceFont = false,
  math = true,
  value = '',
  invalid = false,
  readonly = false,
  saveSource,
  saveStatus,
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
  const latest = useLatest({ getComments, onCommentsToggle })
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
        commentsEnabled: useComments,
        commentsOpen,
        onCommentsOpen: (): void => latest.current?.onCommentsToggle?.(),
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
      commentsOpen,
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

  const toolbar = (
    <FullToolbar
      end={
        saveStatus && !ydoc ? (
          <SaveStatus
            onRetry={saveStatus.retry}
            savedAt={saveStatus.savedAt}
            status={saveStatus.status}
          />
        ) : undefined
      }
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
        onChange={ydoc ? undefined : saveSource}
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
              <TextColumn $interfaceFont={interfaceFont}>
                <Surface
                  $measure={!interfaceFont}
                  invalid={invalid}
                  readonly={readonly}
                />
                <Notes measured={!interfaceFont} />
              </TextColumn>

              {useComments && (
                <>
                  <CommentsPanel
                    canReply={canReplyToComments}
                    isOpen={commentsOpen}
                    onToggle={(): void => onCommentsToggle?.()}
                    user={{
                      userId: waxUser.userId,
                      displayName: waxUser.username,
                    }}
                  />
                  <FloatingShowCommentsButton
                    isOpen={commentsOpen}
                    onToggle={(): void => onCommentsToggle?.()}
                  />
                </>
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
