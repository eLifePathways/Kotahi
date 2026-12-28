import { useMemo } from 'react'
import type { Awareness } from 'y-protocols/awareness'
import type { Doc } from 'yjs'

import type { YjsOptions } from '../../features/yjs'

type WithoutYjs = { wsProvider?: undefined; ydoc?: undefined; name?: string }

type WithYjs = {
  wsProvider: { awareness: Awareness; roomname?: string }
  ydoc: Doc
  name: string
}

export type YjsProps = WithoutYjs | WithYjs

const useYjsOptions = ({
  wsProvider,
  ydoc,
  name,
}: YjsProps): YjsOptions | undefined =>
  useMemo(() => {
    if (!wsProvider || !ydoc) return undefined
    if (!name) throw new Error('A collaborative editor needs a field name')

    return { type: ydoc.getXmlFragment(name), awareness: wsProvider.awareness }
  }, [wsProvider, ydoc, name])

export const yjsKey = ({ wsProvider, ydoc, name }: YjsProps): string =>
  wsProvider && ydoc ? `yjs:${ydoc.guid}:${name}` : 'html'

export default useYjsOptions
