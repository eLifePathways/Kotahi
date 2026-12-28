import { useMemo, type ReactNode } from 'react'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import {
  WaxProvider,
  WaxSurface,
  type FeatureSet,
  type SchemaOrder,
} from '../editor'
import blockQuote from '../features/blockQuote'
import code from '../features/code'
import emphasis from '../features/emphasis'
import handlebars, { type HandlebarsVariable } from '../features/handlebars'
import headings from '../features/headings'
import link from '../features/link'
import lists from '../features/lists'
import smallCaps from '../features/smallCaps'
import strong from '../features/strong'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import title from '../features/title'
import underline from '../features/underline'
import yjs, { type YjsOptions } from '../features/yjs'
import { WordCount } from '../ui'
import BlurArea from './shared/BlurArea'
import { SimpleToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'
import useYjsOptions, { yjsKey, type YjsProps } from './shared/yjs'

// #region features
const simpleOrder: SchemaOrder = {
  nodes: [
    'doc',
    'text',
    'hard_break',
    'paragraph',
    'blockquote',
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
    'underline',
    'handlebars_tag',
    'smallcaps',
    'link',
  ],
}

type SimpleFeatureOptions = {
  handlebarsVariables?: () => HandlebarsVariable[]
  yjs?: YjsOptions
}

export const simpleFeatureSet = ({
  handlebarsVariables,
  yjs: yjsOptions,
}: SimpleFeatureOptions = {}): FeatureSet => ({
  features: [
    code,
    strong,
    emphasis,
    subscript,
    superscript,
    underline,
    smallCaps,
    link,
    blockQuote,
    lists,
    ...(handlebarsVariables
      ? [handlebars({ variables: handlebarsVariables })]
      : []),
    headings,
    title,
    ...(yjsOptions ? [yjs(yjsOptions)] : []),
  ],
  schemaOrder: simpleOrder,
})
// #endregion features

// #region styled
const Wrapper = styled(BlurArea)`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
`

// makes toolbar stick to the top when scrolling a surface taller than the screen
const Menu = styled(SimpleToolbar)`
  background: ${th('colorBackground')};
  position: sticky;
  top: 0;
  z-index: 1;
`

const Surface = styled(WaxSurface)`
  flex: 1;
  min-height: 0;
`
// #endregion styled

export type SimpleWaxEditorProps = YjsProps & {
  className?: string
  'data-testid'?: string
  handlebarsVariables?: HandlebarsVariable[]
  invalid?: boolean
  onBlur?: () => void
  onChange?: (html: string) => void
  placeholder?: string
  readonly?: boolean
  spellCheck?: boolean
  value?: string
}

const SimpleWaxEditor = ({
  'data-testid': testId,
  className,
  handlebarsVariables,
  invalid = false,
  onBlur,
  onChange,
  placeholder = '',
  readonly = false,
  spellCheck = false,
  value = '',

  // only relevant for yjs
  name,
  wsProvider,
  ydoc,
}: SimpleWaxEditorProps): ReactNode => {
  const latestVariables = useLatest(handlebarsVariables)
  const yjsOptions = useYjsOptions({ wsProvider, ydoc, name })
  const withHandlebars = !!handlebarsVariables

  const featureSet = useMemo(
    () =>
      simpleFeatureSet({
        handlebarsVariables: withHandlebars
          ? (): HandlebarsVariable[] => latestVariables.current ?? []
          : undefined,
        yjs: yjsOptions,
      }),
    [withHandlebars, latestVariables, yjsOptions],
  )

  return (
    <Wrapper className={className} data-testid={testId} onBlur={onBlur}>
      <WaxProvider
        featureSet={featureSet}
        key={yjsKey({ wsProvider, ydoc, name })}
        onChange={ydoc ? undefined : onChange}
        placeholder={placeholder}
        value={ydoc ? '' : value}
      >
        {!readonly && <Menu />}

        <Surface
          invalid={invalid}
          readonly={readonly}
          spellCheck={spellCheck}
        />

        {!readonly && <WordCount />}
      </WaxProvider>
    </Wrapper>
  )
}

export default SimpleWaxEditor
