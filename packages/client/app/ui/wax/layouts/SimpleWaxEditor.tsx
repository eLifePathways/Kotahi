import { useEffect, useMemo, type ReactNode } from 'react'
import { debounce as delayed } from 'lodash'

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
  debounce?: number
  placeholder?: string
  spellCheck?: boolean
  handlebarsVariables?: HandlebarsVariable[]
  'data-testid'?: string
}

type Save = ((html: string) => void) & { flush: () => void }

const SimpleWaxEditor = ({
  value = '',
  validationStatus,
  readonly = false,
  onBlur,
  onChange,
  debounce = 1000,
  placeholder = '',
  spellCheck = false,
  handlebarsVariables,
  'data-testid': testId,
  wsProvider,
  ydoc,
  name,
}: SimpleWaxEditorProps): ReactNode => {
  const latest = useLatest({ onChange, handlebarsVariables })
  const yjsFeatures = useYjsFeatures({ wsProvider, ydoc, name })
  const withHandlebars = !!handlebarsVariables

  const save = useMemo((): Save => {
    const report = (html: string): void => latest.current?.onChange?.(html)
    if (debounce > 0) return delayed(report, debounce)
    return Object.assign(report, { flush: (): void => {} })
  }, [latest, debounce])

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
        onChange={ydoc ? undefined : save}
        placeholder={placeholder}
        value={ydoc ? '' : value}
      >
        <BlurArea
          onBlur={(): void => {
            save.flush()
            onBlur?.()
          }}
        >
          <SimpleLayout
            readonly={readonly}
            spellCheck={spellCheck}
            testId={testId}
          />
        </BlurArea>
      </WaxProvider>
    </div>
  )
}

export default SimpleWaxEditor
