import type { ReactNode } from 'react'
import { Image } from '../../base/Icons'

import Button from '../../shared/Button'
import { useWax } from '../editor'
import {
  canInsertImage,
  insertAssetImages,
  type AssetFile,
} from '../features/images'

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
    <Button
      aria-label="Insert image"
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
      onMouseDown={(event): void => event.preventDefault()}
      size="small"
      title="Insert image"
      type="text"
    />
  )
}

export default ImageUploadButton
