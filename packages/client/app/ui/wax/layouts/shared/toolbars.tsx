import type { ReactNode } from 'react'
import styled from 'styled-components'
import { grid } from '@coko/client'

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

const End = styled.div`
  align-items: center;
  display: flex;
  gap: ${grid(3)};
  margin-left: auto;
`

const ListTools = (): ReactNode => (
  <>
    <BlockQuoteButton />
    <OrderedListButton />
    <BulletListButton />
    <JoinUpButton />
    <LiftButton />
  </>
)

type PickFromAssets = () => Promise<AssetFile | AssetFile[] | null | undefined>

type SimpleToolbarProps = {
  className?: string
  history?: boolean
  tables?: boolean
  images?: { pickFromAssets: PickFromAssets }
}

export const SimpleToolbar = ({
  className,
  history = false,
  tables = false,
  images,
}: SimpleToolbarProps): ReactNode => (
  <Toolbar className={className}>
    {history && (
      <>
        <UndoButton />
        <RedoButton />
      </>
    )}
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
    {tables && <InsertTableButton />}
    {images && <ImageUploadButton pickFromAssets={images.pickFromAssets} />}
  </Toolbar>
)

type FullToolbarProps = {
  end?: ReactNode
  notes?: boolean
  images?: { pickFromAssets: PickFromAssets }
  tracking?: {
    suggesting: boolean
    onChange: (suggesting: boolean) => void
    locked?: boolean
  }
}

export const FullToolbar = ({
  end,
  notes = true,
  images,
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
    <FindAndReplace />
    {end || tracking ? (
      <End>
        {end}
        {tracking ? (
          <TrackingMode
            disabled={tracking.locked}
            onChange={tracking.onChange}
            suggesting={tracking.suggesting}
          />
        ) : null}
      </End>
    ) : null}
  </Toolbar>
)
