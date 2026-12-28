import { useMemo, type ReactNode } from 'react'
import styled from 'styled-components'
import { th } from '@coko/client'

import {
  WaxProvider,
  WaxSurface,
  type FeatureSet,
  type SchemaOrder,
} from '../editor'
import blockQuote from '../features/blockQuote'
import code from '../features/code'
import emphasis from '../features/emphasis'
import findAndReplace from '../features/findAndReplace'
import headings from '../features/headings'
import images, { type AssetFile } from '../features/images'
import link from '../features/link'
import lists from '../features/lists'
import smallCaps from '../features/smallCaps'
import strikethrough from '../features/strikethrough'
import strong from '../features/strong'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import tables from '../features/tables'
import title from '../features/title'
import underline from '../features/underline'
import BlurArea from './shared/BlurArea'
import { FullToolbar } from './shared/toolbars'

const contentOrder: SchemaOrder = {
  nodes: [
    'doc',
    'text',
    'hard_break',
    'paragraph',
    'figure',
    'figcaption',
    'image',
    'blockquote',
    'table',
    'table_caption',
    'table_body',
    'table_row',
    'table_cell',
    'table_header',
    'list_item',
    'bulletlist',
    'orderedlist',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
    'title',
  ],
  marks: [
    'code',
    'strong',
    'em',
    'subscript',
    'superscript',
    'strikethrough',
    'underline',
    'smallcaps',
    'link',
  ],
}

export const contentFeatureSet = (): FeatureSet => ({
  features: [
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
    tables,
    headings,
    title,
  ],
  schemaOrder: contentOrder,
})

const Grid = styled.div<{ $readonly?: boolean }>`
  display: grid;
  grid-template:
    'menu' ${(props): string => (props.$readonly ? '0' : 'minmax(40px, auto)')}
    'editor' 1fr
    / 100%;
  height: 100%;
  position: relative;
`

const Menu = styled.div`
  align-items: center;
  background: #fff;
  border: 1px solid ${th('color.gray80')};
  display: flex;
  flex-wrap: wrap;
  font-size: 12.8px;
  grid-area: menu;
  height: fit-content;
  max-width: 100%;
  min-height: 40px;
  position: sticky;
  top: -20px;
  z-index: 5;
`

const FullWaxEditorGrid = styled.div`
  grid-area: editor;
  height: 18rem;
  position: relative;
  z-index: 0;
`

const EditorDiv = styled.div`
  height: 100%;
  position: relative;
`

const Surface = styled(WaxSurface)`
  height: 100%;
`

const Container = styled.div`
  height: 96%;
  position: relative;
  width: 100%;

  @media screen and (width >= 1440px) {
    .full-wax-editor-grid {
      height: 100%;
      min-height: 250px;
      position: absolute;
      width: 100%;
    }
  }
`

const WaxContainer = styled.div`
  height: 100%;
  position: relative;
`

export type ContentWaxEditorProps = {
  value?: string
  onChange?: (html: string) => void
  onBlur?: () => void
  placeholder?: string
  readonly?: boolean
  onAssetManager?: () => Promise<AssetFile | AssetFile[] | null>
}

const ContentWaxEditor = ({
  value = '',
  onChange,
  onBlur,
  placeholder = '',
  readonly = false,
  onAssetManager,
}: ContentWaxEditorProps): ReactNode => {
  const featureSet = useMemo(() => contentFeatureSet(), [])

  return (
    <Container>
      <WaxProvider
        featureSet={featureSet}
        onChange={onChange}
        placeholder={placeholder}
        value={value}
      >
        <BlurArea onBlur={onBlur}>
          <WaxContainer id="wax-container">
            <Grid $readonly={readonly}>
              <Menu className="waxmenu">
                <FullToolbar
                  findAndReplace={false}
                  images={
                    onAssetManager
                      ? { pickFromAssets: onAssetManager }
                      : undefined
                  }
                  notes={false}
                />
              </Menu>
              <FullWaxEditorGrid className="full-wax-editor-grid">
                <EditorDiv className="wax-surface-scroll">
                  <Surface readonly={readonly} />
                </EditorDiv>
              </FullWaxEditorGrid>
            </Grid>
          </WaxContainer>
        </BlurArea>
      </WaxProvider>
    </Container>
  )
}

export default ContentWaxEditor
