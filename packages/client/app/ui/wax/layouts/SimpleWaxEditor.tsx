import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { debounce } from 'lodash'

import { WaxProvider } from '../editor'
import type { HandlebarsVariable } from '../features/handlebars'
import { createHandlebarsListener } from '../ui'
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
  const latestOnChange = useLatest(onChange)
  const yjsFeatures = useYjsFeatures({ wsProvider, ydoc, name })
  const [listener] = useState(createHandlebarsListener)
  const withHandlebars = !!handlebarsVariables

  const save = useMemo(
    () => debounce((html: string) => latestOnChange.current?.(html), 1000),
    [latestOnChange],
  )

  useEffect(() => (): void => save.flush(), [save])

  const featureSet = useMemo(
    () =>
      addFeatures(
        simpleFeatureSet({
          handlebarsActions: withHandlebars ? listener.onAction : undefined,
        }),
        yjsFeatures,
      ),
    [withHandlebars, listener, yjsFeatures],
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
          <SimpleLayout
            handlebars={
              handlebarsVariables
                ? { listener, variables: handlebarsVariables }
                : undefined
            }
            readonly={readonly}
            spellCheck={spellCheck}
          />
        </BlurArea>
      </WaxProvider>
    </div>
  )
}

export default SimpleWaxEditor
