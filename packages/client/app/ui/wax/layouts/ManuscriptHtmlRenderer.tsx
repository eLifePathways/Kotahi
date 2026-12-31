import { useEffect, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { WaxProvider, WaxSurface, useWax } from '../editor'
import { jatsLabels } from '../features/jatsTags'
import { manuscriptFeatureSet } from './ManuscriptWaxEditor'

type ManuscriptHtmlRendererProps = {
  value: string
  onRender: (html: string) => void
  citationStyleName?: string
  readonly?: boolean
}

const Capture = ({
  onRender,
}: Pick<ManuscriptHtmlRendererProps, 'onRender'>): null => {
  const { view } = useWax()

  useEffect(() => {
    if (view) onRender(view.dom.outerHTML)
  }, [view, onRender])

  return null
}

const ManuscriptHtmlRenderer = ({
  value,
  onRender,
  citationStyleName,
  readonly = true,
}: ManuscriptHtmlRendererProps): ReactNode => {
  const { t } = useTranslation()

  const featureSet = useMemo(
    () =>
      manuscriptFeatureSet({
        commentsEnabled: false,
        citation: { readOnly: true, styleName: citationStyleName },
        jatsLabels: Object.fromEntries(
          jatsLabels.map(label => [label, t(`waxEditor.${label}`)]),
        ),
      }),
    [citationStyleName, t],
  )

  return (
    <WaxProvider featureSet={featureSet} value={value}>
      <WaxSurface readonly={readonly} />
      <Capture onRender={onRender} />
    </WaxProvider>
  )
}

export default ManuscriptHtmlRenderer
