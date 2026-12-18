import type { ReactNode } from 'react'

import characters from './characters'
import {
  AcceptChangesButton,
  BlockQuoteButton,
  BlockTypeSelect,
  BulletListButton,
  CodeButton,
  EmphasisButton,
  FindAndReplace,
  FullScreenButton,
  ImageUploadButton,
  InsertTableButton,
  JoinUpButton,
  LiftButton,
  LinkButton,
  MoreTools,
  NoteButton,
  OrderedListButton,
  RedoButton,
  RejectChangesButton,
  ShowChangesButton,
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
import type {
  TrackingUser,
  TrackPermissions,
} from '../../features/trackChanges'

const ListTools = (): ReactNode => (
  <>
    <BlockQuoteButton />
    <OrderedListButton />
    <BulletListButton />
    <JoinUpButton />
    <LiftButton />
  </>
)

export const SimpleToolbar = (): ReactNode => (
  <Toolbar>
    <BlockTypeSelect />
    <EmphasisButton />
    <LinkButton />
    <StrongButton />
    <SubscriptButton />
    <SuperscriptButton />
    <UnderlineButton />
    <SmallCapsButton />
    <SpecialCharacters characters={characters} />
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
  fullScreen: { value: boolean; onChange: (fullScreen: boolean) => void }
}

export const FullToolbar = ({
  notes = true,
  images,
  findAndReplace = true,
  tracking,
  fullScreen,
}: FullToolbarProps): ReactNode => (
  <Toolbar>
    <UndoButton />
    <RedoButton />
    <BlockTypeSelect />
    <EmphasisButton />
    <LinkButton />
    <StrongButton />
    <MoreTools>
      <SuperscriptButton />
      <SubscriptButton />
      <SmallCapsButton />
      <UnderlineButton />
      <StrikethroughButton />
      <CodeButton />
    </MoreTools>
    <SpecialCharacters characters={characters} />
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
    <FullScreenButton
      fullScreen={fullScreen.value}
      onChange={fullScreen.onChange}
    />
  </Toolbar>
)

type TrackCommentOptionsProps = {
  user: TrackingUser
  permissions: TrackPermissions
}

export const TrackCommentOptions = ({
  user,
  permissions,
}: TrackCommentOptionsProps): ReactNode => (
  <>
    <ShowChangesButton />
    <AcceptChangesButton permissions={permissions} user={user} />
    <RejectChangesButton permissions={permissions} user={user} />
  </>
)

export const fullScreenStyle = (fullScreen: boolean): Record<string, string> =>
  fullScreen
    ? {
        backgroundColor: '#fff',
        height: '100%',
        left: '0',
        margin: '0',
        padding: '0',
        position: 'fixed',
        top: '0',
        width: '100%',
        zIndex: '99999',
      }
    : {}
