import type { ReactNode } from 'react'

import {
  BlockQuoteButton,
  BlockTypeSelect,
  BulletListButton,
  CodeButton,
  EmphasisButton,
  FindAndReplace,
  ImageUploadButton,
  InsertTableButton,
  JoinUpButton,
  LiftButton,
  LinkButton,
  MoreTools,
  NoteButton,
  OrderedListButton,
  RedoButton,
  SmallCapsButton,
  SpecialCharacters,
  StrikethroughButton,
  StrongButton,
  SubscriptButton,
  SuperscriptButton,
  Toolbar,
  TrackingMode,
  UnderlineButton,
  UndoButton,
} from '../../ui'
import type { AssetFile } from '../../features/images'

const ListTools = (): ReactNode => (
  <>
    <BlockQuoteButton />
    <OrderedListButton />
    <BulletListButton />
    <JoinUpButton />
    <LiftButton />
  </>
)

export const SimpleToolbar = ({
  className,
}: {
  className?: string
}): ReactNode => (
  <Toolbar className={className}>
    <BlockTypeSelect />
    <StrongButton />
    <EmphasisButton />
    <LinkButton />
    <UnderlineButton />
    <SubscriptButton />
    <SuperscriptButton />
    <SmallCapsButton />
    <SpecialCharacters />
    <ListTools />
  </Toolbar>
)

type FullToolbarProps = {
  notes?: boolean
  images?: {
    pickFromAssets: () => Promise<AssetFile | AssetFile[] | null | undefined>
  }
  findAndReplace?: boolean
  tracking?: {
    suggesting: boolean
    onChange: (suggesting: boolean) => void
    locked?: boolean
  }
}

export const FullToolbar = ({
  notes = true,
  images,
  findAndReplace = true,
  tracking,
}: FullToolbarProps): ReactNode => (
  <Toolbar>
    <UndoButton />
    <RedoButton />
    <BlockTypeSelect />
    <StrongButton />
    <EmphasisButton />
    <LinkButton />
    <MoreTools>
      <SuperscriptButton />
      <SubscriptButton />
      <SmallCapsButton />
      <UnderlineButton />
      <StrikethroughButton />
      <CodeButton />
    </MoreTools>
    <SpecialCharacters />
    <ListTools />
    {notes ? <NoteButton /> : null}
    <InsertTableButton />
    {images ? (
      <ImageUploadButton pickFromAssets={images.pickFromAssets} />
    ) : null}
    {findAndReplace ? <FindAndReplace /> : null}
    {tracking ? (
      <TrackingMode
        disabled={tracking.locked}
        onChange={tracking.onChange}
        suggesting={tracking.suggesting}
      />
    ) : null}
  </Toolbar>
)
