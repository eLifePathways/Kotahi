import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'
import { th, grid } from '@coko/client'

import { useWax, WaxSurface } from '../../editor'
import { getComments } from '../../features/comments'
import { jatsLabelStyle } from '../../features/jatsTags'
import { findNotes } from '../../features/notes'
import {
  ChangeNavigator,
  CommentsPanel,
  NotesPanel,
  ShowChangesSwitch,
  WordCount,
} from '../../ui'

// this grid goes around the menu and the editor area beneath it.
const Grid = styled.div<{ $readonly?: boolean; $production?: boolean }>`
  display: grid;
  grid-template:
    'menu' ${(props): string => (props.$readonly ? '0' : 'minmax(40px, auto)')}
    'editor' 1fr
    / 100%;
  ${(props): string | false =>
    props.$production && 'min-height: calc(100vh - 142px);'}
  position: relative;
  /* :focus-within {
    z-index: 10000;
  } */
`

const Menu = styled.div`
  align-items: center;
  background: #fff;
  border-bottom: 1px solid ${th('color.gray90')};
  display: flex;
  flex-wrap: wrap;
  font-size: 80%;
  grid-area: menu;
  height: fit-content;
  max-width: 100%;
  min-height: 40px;
  padding-top: ${grid(2)};
  position: sticky;
  top: 0;
  z-index: 5;

  > div:last-child {
    border: ${th('borderWidth')} ${th('borderStyle')} ${th('colorFurniture')};

    /* stylelint-disable-next-line declaration-no-important */
    margin-left: 0 !important;
    margin-right: ${grid(5)};
  }

  > div:nth-last-of-type(-n + 2) {
    margin-left: auto;
  }

  > div[data-name='Tables'] {
    border-right: none;
  }
`

const FullWaxEditorGrid = styled.div`
  display: grid;
  grid-area: editor;
  /* stylelint-disable-next-line value-keyword-case */
  grid-template-columns: [editorCol] auto [commentsCol] 0;
  /* stylelint-disable-next-line value-keyword-case */
  grid-template-rows: [editorRow] auto [notesRow] auto [infoRow] 40px;
  position: relative;
  z-index: 0;
`

const EditorDiv = styled.div`
  grid-column-start: editorCol;
  grid-row-start: editorRow;
  position: relative;
`

const EditorContainer = styled.div`
  height: 100%;
  width: 65%;
`

const ProductionSurface = styled(WaxSurface)`
  height: 100%;

  & > [contenteditable] {
    border: none;
    border-radius: 0;
    border-right: 1px solid #ecedf1;
    height: auto;
    min-height: 100%;
    padding: 45px 25px 25px;
  }
`

const ReadOnlyEditorDiv = styled.div`
  background-color: ${th('color.backgroundA')};
  grid-column-start: editorCol;
  grid-row-start: editorRow;
  padding: 16px;
  position: relative;
`

const InfoContainer = styled.div`
  bottom: 0;
  position: absolute;
  right: ${grid(2)};
  z-index: 999;
`

// this is for ProductionWaxEditor //

const ProductionEditorDiv = styled.div`
  background-color: ${th('color.backgroundA')};
  border-bottom-left-radius: 6px;
  display: flex;
  flex-grow: 1;
`

const EditorArea = styled.div`
  flex-grow: 1;
`

const SideMenu = styled.div`
  background: ${th('colorBackgroundToolBar')}; /* TODO is this color defined? */
  border-right: ${th('borderWidth')} ${th('borderStyle')} ${th('color.gray60')};
  height: 100%;
  min-width: 200px; /* We can shrink this now if we want! */
`
const WaxSurfaceScroll = styled.div`
  box-sizing: border-box;
  display: flex;
  height: 100%;
  overflow-y: auto;
  position: relative;
  width: 100%;
`

const CommentsContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 35%;
`

const CommentTrackToolsContainer = styled.div<{
  $authorComments?: boolean
}>`
  /* background: white; */
  align-self: flex-end;
  display: flex;
  /* margin-right: 30px; */
  padding-top: 5px;
  position: fixed;
  user-select: none;
  z-index: 0;
  /* z-index: 1; */

  & button {
    font-size: 15px;
  }

  & ~ div > div > div > button {
    ${(props): string | false => props.$authorComments && 'display: none;'}
  }
`

const CommentTrackTools = styled.div`
  display: flex;
  font-size: 12px;
  margin-left: auto;
  position: relative;
  /* white-space: nowrap; */
  z-index: 1;
`

const CommentTrackOptions = styled.div`
  bottom: 5px;
  display: flex;
  margin-left: 10px;
  max-width: 100%;
  /* overflow-x: auto; */
  position: relative;
`

const NotesAreaContainer = styled.div`
  background: ${th('color.backgroundA')};
  bottom: ${grid(-2)};
  box-shadow: 0 ${grid(-0.3)} ${grid(0.5)} ${grid(-0.2)} gray;
  display: flex; /* this is so that comments on notes appear beside the notes */
  grid-column-start: editorCol;
  grid-row-start: notesRow;
  /* height: 20vh;
  overflow-y: scroll;
  position: sticky; */
  width: 100%;

  &.productionnotes {
    grid-column-start: initial;
    grid-row-start: initial;
    position: relative;
  }

  .ProseMirror {
    display: inline;
  }
`

const ReadOnlyNotesAreaContainer = styled.div`
  background: ${th('color.backgroundA')};
  border-top: 1px solid ${th('color.gray90')};
  grid-column-start: editorCol;
  grid-row-start: notesRow;
  width: 100%;

  .ProseMirror {
    display: inline;
  }
`

const NotesContainer = styled.div`
  counter-reset: footnote-view;
  display: flex;
  flex-direction: column;
  padding-bottom: ${grid(4)};
  padding-left: 32px;
  width: calc(100% - ${grid(4)});

  & > div > div > div:first-child {
    margin-top: 4px; /* fix alignment of numbers */
  }
`

const Notes = ({ readonly }: { readonly: boolean }): ReactNode => {
  const { doc } = useWax().state
  const count = useMemo(() => findNotes(doc).length, [doc])
  if (!count) return null
  const Container = readonly ? ReadOnlyNotesAreaContainer : NotesAreaContainer

  return (
    <Container className="productionnotes panelWrapper">
      <NotesContainer id="notes-container">
        <NotesPanel />
      </NotesContainer>
    </Container>
  )
}

export type CommentsArea = {
  user: { userId: string; displayName: string; username: string }
  hideTools?: boolean
  toolsPosition?: CSSProperties['position']
}

const Comments = ({
  user,
  hideTools,
  toolsPosition,
}: CommentsArea): ReactNode => {
  const { state } = useWax()
  const count = getComments(state).length

  return (
    <CommentsContainer>
      <CommentTrackToolsContainer
        $authorComments={hideTools}
        style={toolsPosition ? { position: toolsPosition } : undefined}
      >
        <CommentTrackTools>
          {count} COMMENTS
          <CommentTrackOptions>
            <ChangeNavigator />
            <ShowChangesSwitch />
          </CommentTrackOptions>
        </CommentTrackTools>
      </CommentTrackToolsContainer>
      <CommentsPanel showTitle user={user} />
    </CommentsContainer>
  )
}

type ManuscriptLayoutProps = {
  invalid?: boolean
  readonly: boolean
  toolbar: ReactNode
  sideMenu?: ReactNode
  comments?: CommentsArea
}

const useLayoutStyle = (): CSSProperties => {
  const { t } = useTranslation()

  return useMemo(() => jatsLabelStyle(label => t(`waxEditor.${label}`)), [t])
}

export const FullLayout = ({
  invalid,
  readonly,
  toolbar,
}: Omit<ManuscriptLayoutProps, 'sideMenu' | 'comments'>): ReactNode => (
  <div id="wax-container" style={useLayoutStyle()}>
    <Grid $readonly={readonly}>
      {readonly ? null : <Menu className="waxmenu">{toolbar}</Menu>}
      <FullWaxEditorGrid>
        {readonly ? (
          <ReadOnlyEditorDiv className="wax-surface-scroll panelWrapper">
            <WaxSurface invalid={invalid} readonly={readonly} />
          </ReadOnlyEditorDiv>
        ) : (
          <EditorDiv className="wax-surface-scroll panelWrapper">
            <WaxSurface invalid={invalid} readonly={readonly} />
          </EditorDiv>
        )}
        <Notes readonly={readonly} />
        <InfoContainer>
          <WordCount />
        </InfoContainer>
      </FullWaxEditorGrid>
    </Grid>
  </div>
)

export const ProductionLayout = ({
  invalid,
  readonly,
  toolbar,
  sideMenu,
  comments,
}: ManuscriptLayoutProps): ReactNode => (
  <div id="main-wax-editor" style={useLayoutStyle()}>
    <Grid $production $readonly={readonly}>
      <Menu className="waxmenu">{toolbar}</Menu>
      <ProductionEditorDiv>
        {sideMenu ? <SideMenu>{sideMenu}</SideMenu> : null}
        <EditorArea className="editorArea production">
          <WaxSurfaceScroll className="panelWrapper">
            <EditorContainer>
              <ProductionSurface invalid={invalid} readonly={readonly} />
            </EditorContainer>
            {comments ? <Comments {...comments} /> : null}
          </WaxSurfaceScroll>
          <Notes readonly={readonly} />
        </EditorArea>
        <InfoContainer>
          <WordCount />
        </InfoContainer>
      </ProductionEditorDiv>
    </Grid>
  </div>
)
