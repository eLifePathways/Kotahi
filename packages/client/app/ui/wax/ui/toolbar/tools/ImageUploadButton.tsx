import type { ReactNode } from 'react'
import { Image } from '../../../../base/Icons'

import { useWax } from '../../../editor'
import {
  canInsertImage,
  insertAssetImages,
  type AssetFile,
} from '../../../features/images'
import ToolbarButton from '../ToolbarButton'

type ImageUploadButtonProps = {
  pickFromAssets: () => Promise<AssetFile | AssetFile[] | null | undefined>
}

const ImageUploadButton = ({
  pickFromAssets,
}: ImageUploadButtonProps): ReactNode => {
  const {
    active: { view, state },
  } = useWax()
  const enabled = canInsertImage(state)

  return (
    <ToolbarButton
      disabled={!enabled}
      icon={<Image />}
      onClick={async (): Promise<void> => {
        const picked = await pickFromAssets()
        if (!view || !picked) return
        insertAssetImages(Array.isArray(picked) ? picked : [picked])(
          view.state,
          view.dispatch,
        )
      }}
      title="Insert image"
    />
  )
}

export default ImageUploadButton
