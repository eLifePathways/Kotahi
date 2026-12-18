/* eslint-disable react/prop-types */

import React, { useState, useContext, useEffect, useRef } from 'react'
import { WebsocketProvider } from 'y-websocket'
import * as Y from 'yjs'

import { yjsWebSocketServerUrl, uuid } from '@coko/client'

import { ConfigContext } from '../config/src'

const YjsContext = React.createContext({
  wsProvider: null,
  ydoc: null,
  createYjsProvider: () => {},
})

const { Provider } = YjsContext

const arrayColor = [
  '#4363d8',
  '#ffe119',
  '#800000',
  '#dcbeff',
  '#000075',
  '#f58231',
  '#469990',
  '#f032e6',
  '#9a6324',
  '#42d4f4',
  '#e6194b',
  '#fabed4',
  '#3cb44b',
  '#911eb4',
  '#bfef45',
  '#808000',
  '#ffd8b1',
  '#aaffc3',
]

const YjsProvider = ({ children }) => {
  const { groupId } = useContext(ConfigContext)
  const [wsProvider, setWsProvider] = useState(null)
  const [ydoc, setYDoc] = useState(null)

  const current = useRef({ provider: null, doc: null })

  const destroyCurrent = () => {
    current.current.provider?.destroy()
    current.current.doc?.destroy()
    current.current = { provider: null, doc: null }
  }

  useEffect(() => destroyCurrent, [])

  const createYjsProvider = ({ currentUser, object, identifier }) => {
    if (!object) {
      throw new Error('You need to specify a collaborativeObject')
    }

    if (!identifier) {
      throw new Error('You need to specify a Identifier')
    }

    destroyCurrent()

    const ydocInstance = new Y.Doc()
    setYDoc(ydocInstance)

    const provider = new WebsocketProvider(
      yjsWebSocketServerUrl,
      identifier,
      ydocInstance,
      {
        params: {
          token: localStorage.getItem('token') || '',
          groupId,
          ...object,
        },
      },
    )

    const color = arrayColor[Math.floor(Math.random() * arrayColor.length)]

    if (currentUser) {
      provider.awareness.setLocalStateField('user', {
        id: currentUser.id || uuid(),
        color,
        name: currentUser.username || currentUser.email || 'Anonymous',
      })
    }

    current.current = { provider, doc: ydocInstance }
    setWsProvider(provider)
  }

  return (
    <Provider
      value={{
        wsProvider,
        ydoc,
        createYjsProvider,
      }}
    >
      {children}
    </Provider>
  )
}

export { YjsProvider }

export default YjsContext
