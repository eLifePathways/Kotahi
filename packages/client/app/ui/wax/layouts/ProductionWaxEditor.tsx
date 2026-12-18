import { useMemo, useState, type ReactNode } from 'react'

import { WaxProvider } from '../editor'
import type {
  FindReference,
  FormatCallouts,
  FormatReference,
  ParseReference,
} from '../features/citation'
import type { Comment } from '../features/comments'
import type { AssetFile } from '../features/images'
import { JatsSideMenu } from '../ui'
import { addFeatures, productionFeatureSet, type AiConfig } from './featureSets'
import { ProductionLayout } from './shared/ManuscriptLayout'
import { FullToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'
import { allowAll, toWaxUser, type KotahiUser } from './shared/user'
import useYjsFeatures, { yjsKey, type YjsProps } from './shared/yjs'

export type ProductionWaxEditorProps = YjsProps & {
  aiConfig?: AiConfig
  updateAnystyle?: ParseReference
  updateCrossRef?: FindReference
  updateCiteProc?: FormatReference
  updateCallout?: FormatCallouts
  value?: string
  validationStatus?: string
  readonly?: boolean
  saveSource?: ((html: string) => void) | null
  getComments?: (comments: Comment[]) => void
  setComments?: () => Comment[]
  placeholder?: string
  useComments?: boolean
  user?: KotahiUser
  manuscriptId?: string
  onAssetManager?: (
    manuscriptId?: string,
  ) => Promise<AssetFile | AssetFile[] | null>
  isAuthorProofingVersion?: boolean
  getDataFromDatacite?: boolean
  citationStyleName?: string
  suggesting?: boolean
  onSuggestingChange?: (suggesting: boolean) => void
}

const ProductionWaxEditor = ({
  aiConfig,
  updateAnystyle,
  updateCrossRef,
  updateCiteProc,
  updateCallout,
  value = '',
  validationStatus = '',
  readonly = false,
  saveSource,
  getComments,
  setComments,
  placeholder = '',
  useComments = true,
  user,
  manuscriptId,
  onAssetManager,
  isAuthorProofingVersion = false,
  getDataFromDatacite = false,
  citationStyleName,
  suggesting = false,
  onSuggestingChange,
  wsProvider,
  ydoc,
  name,
}: ProductionWaxEditorProps): ReactNode => {
  const latest = useLatest({ getComments })
  const [fullScreen, setFullScreen] = useState(false)
  const [initialComments] = useState(() => setComments?.() ?? [])
  const yjsFeatures = useYjsFeatures({ wsProvider, ydoc, name })
  const waxUser = toWaxUser(user)
  const { userId, username } = waxUser
  const trackingOn = isAuthorProofingVersion || suggesting

  const featureSet = useMemo(
    () =>
      addFeatures(
        productionFeatureSet({
          initialComments,
          onCommentsChange: (comments): void =>
            latest.current?.getComments?.(comments),
          trackChanges: { enabled: trackingOn, user: { userId, username } },
          ai: isAuthorProofingVersion ? undefined : aiConfig,
          formatCallouts: isAuthorProofingVersion ? undefined : updateCallout,
          formatReference: updateCiteProc,
          parseReference: updateAnystyle,
          findReference: updateCrossRef,
          getDataFromDatacite,
          styleName: citationStyleName,
        }),
        yjsFeatures,
      ),
    [
      initialComments,
      latest,
      yjsFeatures,
      trackingOn,
      userId,
      username,
      isAuthorProofingVersion,
      aiConfig,
      updateCallout,
      updateCiteProc,
      updateAnystyle,
      updateCrossRef,
      getDataFromDatacite,
      citationStyleName,
    ],
  )

  const toolbar = (
    <FullToolbar
      fullScreen={{ value: fullScreen, onChange: setFullScreen }}
      images={
        onAssetManager
          ? {
              pickFromAssets: (): Promise<AssetFile | AssetFile[] | null> =>
                onAssetManager(manuscriptId),
            }
          : undefined
      }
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
    <div className={validationStatus}>
      <WaxProvider
        featureSet={featureSet}
        key={yjsKey({ wsProvider, ydoc, name })}
        onChange={saveSource ?? undefined}
        placeholder={placeholder}
        value={value}
      >
        <ProductionLayout
          comments={
            useComments
              ? {
                  user: {
                    userId: waxUser.userId,
                    displayName: waxUser.username,
                    username: waxUser.username,
                  },
                  permissions: allowAll(!readonly),
                }
              : undefined
          }
          fullScreen={fullScreen}
          readonly={readonly}
          sideMenu={<JatsSideMenu />}
          toolbar={toolbar}
        />
      </WaxProvider>
    </div>
  )
}

export default ProductionWaxEditor
