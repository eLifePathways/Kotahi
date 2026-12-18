import { useMemo } from 'react'
import type { Awareness } from 'y-protocols/awareness'
import type { Doc } from 'yjs'

import yjs from '../../features/yjs'
import type { WaxFeature } from '../../editor'

type LocalProps = { wsProvider?: undefined; ydoc?: undefined; name?: string }

type CollaborativeProps = {
  wsProvider: { awareness: Awareness; roomname?: string }
  ydoc: Doc
  name: string
}

export type YjsProps = LocalProps | CollaborativeProps

const useYjsFeatures = ({ wsProvider, ydoc, name }: YjsProps): WaxFeature[] =>
  useMemo(() => {
    if (!wsProvider || !ydoc) return []
    if (!name) throw new Error('A collaborative editor needs a field name')

    return [
      yjs({
        type: ydoc.getXmlFragment(name),
        awareness: wsProvider.awareness,
      }),
    ]
  }, [wsProvider, ydoc, name])

export const yjsKey = ({ wsProvider, ydoc, name }: YjsProps): string =>
  wsProvider && ydoc ? `yjs:${ydoc.guid}:${name}` : 'local'

export default useYjsFeatures
