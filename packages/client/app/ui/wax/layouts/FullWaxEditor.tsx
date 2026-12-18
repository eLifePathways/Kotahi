import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { debounce } from 'lodash'

import { WaxProvider } from '../editor'
import type { Comment } from '../features/comments'
import type { AssetFile } from '../features/images'
import { addFeatures, fullFeatureSet, type AiConfig } from './featureSets'
import { ActiveViewDom } from './shared/EditorEffects'
import { FullLayout, ProductionLayout } from './shared/ManuscriptLayout'
import { FullToolbar } from './shared/toolbars'
import useLatest from './shared/useLatest'
import { allowAll, toWaxUser, type KotahiUser } from './shared/user'
import useYjsFeatures, { yjsKey, type YjsProps } from './shared/yjs'

export type FullWaxEditorProps = YjsProps & {
  aiConfig?: AiConfig
  onAssetManager?: (
    manuscriptId?: string,
  ) => Promise<AssetFile | AssetFile[] | null>
  commentsToolPosition?: CSSProperties['position']
  hideNotes?: boolean
  hideImages?: boolean
  math?: boolean
  value?: string
  validationStatus?: string
  readonly?: boolean
  saveSource?: (html: string) => void
  getComments?: (comments: Comment[]) => void
  setComments?: () => Comment[]
  placeholder?: string
  useComments?: boolean
  authorComments?: boolean
  user?: KotahiUser
  manuscriptId?: string
  getActiveViewDom?: (html: string) => void
  citationStyleName?: string
  suggesting?: boolean
  onSuggestingChange?: (suggesting: boolean) => void
}

const FullWaxEditor = ({
  aiConfig,
  onAssetManager,
  commentsToolPosition,
  hideNotes = false,
  hideImages = false,
  math = true,
  value = '',
  validationStatus,
  readonly = false,
  saveSource,
  getComments,
  setComments,
  placeholder = '',
  useComments = false,
  authorComments = false,
  user,
  manuscriptId,
  getActiveViewDom,
  citationStyleName,
  suggesting = false,
  onSuggestingChange,
  wsProvider,
  ydoc,
  name,
}: FullWaxEditorProps): ReactNode => {
  const latest = useLatest({ saveSource, getComments, ydoc })
  const [fullScreen, setFullScreen] = useState(false)
  const [initialComments] = useState(() => setComments?.() ?? [])

  const yjsFeatures = useYjsFeatures({ wsProvider, ydoc, name })
  const waxUser = toWaxUser(user)
  const { userId, username } = waxUser

  const featureSet = useMemo(
    () =>
      addFeatures(
        fullFeatureSet({
          initialComments,
          onCommentsChange: (comments): void =>
            latest.current?.getComments?.(comments),
          trackChanges: { enabled: suggesting, user: { userId, username } },
          math,
          ai: aiConfig,
          citationStyleName,
        }),
        yjsFeatures,
      ),
    [
      initialComments,
      latest,
      yjsFeatures,
      suggesting,
      userId,
      username,
      math,
      aiConfig,
      citationStyleName,
    ],
  )

  const save = useMemo(
    () =>
      debounce((html: string) => {
        if (!latest.current?.ydoc) latest.current?.saveSource?.(html)
      }, 500),
    [latest],
  )

  useEffect(() => {
    const flush = (): void => {
      save.flush()
    }

    window.addEventListener('pagehide', flush)

    return (): void => {
      window.removeEventListener('pagehide', flush)
      save.flush()
    }
  }, [save])

  const permissions = allowAll(!readonly)

  const toolbar = (
    <FullToolbar
      fullScreen={{ value: fullScreen, onChange: setFullScreen }}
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
          ? { suggesting, onChange: onSuggestingChange }
          : undefined
      }
    />
  )

  return (
    <div className={validationStatus}>
      <WaxProvider
        featureSet={featureSet}
        key={yjsKey({ wsProvider, ydoc, name })}
        onChange={ydoc ? undefined : save}
        placeholder={placeholder}
        value={ydoc ? '' : value}
      >
        <ActiveViewDom onChange={getActiveViewDom} />
        {useComments ? (
          <ProductionLayout
            comments={{
              user: {
                userId: waxUser.userId,
                displayName: waxUser.username,
                username: waxUser.username,
              },
              permissions,
              hideTools: authorComments,
              toolsPosition: commentsToolPosition,
            }}
            fullScreen={fullScreen}
            readonly={readonly}
            toolbar={toolbar}
          />
        ) : (
          <FullLayout
            fullScreen={fullScreen}
            readonly={readonly}
            toolbar={toolbar}
          />
        )}
      </WaxProvider>
    </div>
  )
}

export default FullWaxEditor
