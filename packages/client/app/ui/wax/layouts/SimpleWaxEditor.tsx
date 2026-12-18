import { useEffect, useMemo, type ReactNode } from 'react'
import { debounce } from 'lodash'

import { WaxProvider } from '../editor'
import type { HandlebarsVariable } from '../features/handlebars'
import { addFeatures, simpleFeatureSet } from './featureSets'
import BlurArea from './shared/BlurArea'
import SimpleLayout from './shared/SimpleLayout'
import useLatest from './shared/useLatest'
import useYjsFeatures, { yjsKey, type YjsProps } from './shared/yjs'

export type SimpleWaxEditorProps = YjsProps & {
  value?: string
  validationStatus?: string
  readonly?: boolean
  onBlur?: () => void
  onChange?: (html: string) => void
  placeholder?: string
  spellCheck?: boolean
  handlebarsVariables?: HandlebarsVariable[]
}

const SimpleWaxEditor = ({
  value = '',
  validationStatus,
  readonly = false,
  onBlur,
  onChange,
  placeholder = '',
  spellCheck = false,
  handlebarsVariables,
  wsProvider,
  ydoc,
  name,
}: SimpleWaxEditorProps): ReactNode => {
  const latest = useLatest({ onChange, handlebarsVariables })
  const yjsFeatures = useYjsFeatures({ wsProvider, ydoc, name })
  const withHandlebars = !!handlebarsVariables

  const save = useMemo(
    () => debounce((html: string) => latest.current?.onChange?.(html), 1000),
    [latest],
  )

  useEffect(() => (): void => save.flush(), [save])

  const featureSet = useMemo(
    () =>
      addFeatures(
        simpleFeatureSet({
          handlebarsVariables: withHandlebars
            ? (): HandlebarsVariable[] =>
                latest.current?.handlebarsVariables ?? []
            : undefined,
        }),
        yjsFeatures,
      ),
    [withHandlebars, latest, yjsFeatures],
  )

  return (
    <div className={validationStatus}>
      <WaxProvider
        featureSet={featureSet}
        key={`${yjsKey({ wsProvider, ydoc, name })}:${withHandlebars}`}
        onChange={save}
        placeholder={placeholder}
        value={ydoc ? '' : value}
      >
        <BlurArea
          onBlur={(): void => {
            save.flush()
            onBlur?.()
          }}
        >
          <SimpleLayout readonly={readonly} spellCheck={spellCheck} />
        </BlurArea>
      </WaxProvider>
    </div>
  )
}

export default SimpleWaxEditor
