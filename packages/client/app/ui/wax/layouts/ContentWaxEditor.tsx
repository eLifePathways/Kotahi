import { useMemo, useState, type ReactNode } from 'react'
import styled from 'styled-components'

import { WaxProvider, WaxSurface } from '../editor'
import type { HandlebarsVariable } from '../features/handlebars'
import type { AssetFile } from '../features/images'
import { contentFeatureSet, simpleFeatureSet } from './featureSets'
import BlurArea from './shared/BlurArea'
import useLatest from './shared/useLatest'
import { FullToolbar, SimpleToolbar, fullScreenStyle } from './shared/toolbars'
import {
  EditorDiv,
  FullWaxEditorGrid,
  Grid,
  Menu,
} from './styles/contentStyles'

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
  handlebarsVariables?: HandlebarsVariable[]
  simple?: boolean
}

const ContentWaxEditor = ({
  value = '',
  onChange,
  onBlur,
  placeholder = '',
  readonly = false,
  onAssetManager,
  handlebarsVariables,
  simple = false,
}: ContentWaxEditorProps): ReactNode => {
  const [fullScreen, setFullScreen] = useState(false)
  const latestVariables = useLatest(handlebarsVariables)
  const withHandlebars = !!handlebarsVariables

  const featureSet = useMemo(
    () =>
      simple
        ? simpleFeatureSet({
            handlebarsVariables: withHandlebars
              ? (): HandlebarsVariable[] => latestVariables.current ?? []
              : undefined,
          })
        : contentFeatureSet(),
    [simple, withHandlebars, latestVariables],
  )

  return (
    <Container>
      <WaxProvider
        featureSet={featureSet}
        key={`${simple}:${withHandlebars}`}
        onChange={onChange}
        placeholder={placeholder}
        value={value}
      >
        <BlurArea onBlur={onBlur}>
          <WaxContainer id="wax-container" style={fullScreenStyle(fullScreen)}>
            <Grid $readonly={readonly}>
              <Menu className="waxmenu">
                {simple ? (
                  <SimpleToolbar />
                ) : (
                  <FullToolbar
                    findAndReplace={false}
                    fullScreen={{ value: fullScreen, onChange: setFullScreen }}
                    images={
                      onAssetManager
                        ? { pickFromAssets: onAssetManager }
                        : undefined
                    }
                    notes={false}
                  />
                )}
              </Menu>
              <FullWaxEditorGrid
                $useComments={false}
                className="full-wax-editor-grid"
              >
                <EditorDiv
                  $hideComments
                  className="wax-surface-scroll panelWrapper"
                >
                  <WaxSurface readonly={readonly} />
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
