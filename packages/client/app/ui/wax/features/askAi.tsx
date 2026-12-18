import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Input, type InputRef } from 'antd'
import { isEqual } from 'lodash'
import { DOMParser } from 'prosemirror-model'
import {
  Plugin,
  PluginKey,
  TextSelection,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { sanitize } from 'isomorphic-dompurify'
import styled, { css } from 'styled-components'
import { grid, th } from '@coko/client'

import { Ai, Close, Copy, Delete, Redo, Send } from '../../base/Icons'
import Button from '../../shared/Button'
import ButtonGroup from '../../shared/ButtonGroup'
import { positionMapping } from './helpers'
import {
  Overlay,
  serialize,
  useWax,
  type SelectionAction,
  type WaxFeature,
} from '../editor'

type Range = { from: number; to: number }

export type AskAiRequest = {
  prompt: string
  selection: string
  previousAnswer?: string
}

export type AskAiConfig = {
  transform?: (request: AskAiRequest) => Promise<string>
  freeTextPrompts?: boolean
  customPrompts?: string[]
}

type AskAiState = { config: AskAiConfig; range: Range | null; opened: number }

type AskAiMeta = { config: AskAiConfig } | { range: Range | null }

const askAiKey = new PluginKey<AskAiState>('askAi')

const askAiPlugin = (initialConfig: AskAiConfig): Plugin<AskAiState> =>
  new Plugin<AskAiState>({
    key: askAiKey,
    state: {
      init: (): AskAiState => ({
        config: initialConfig,
        range: null,
        opened: 0,
      }),
      apply(tr, value): AskAiState {
        const meta = tr.getMeta(askAiKey) as AskAiMeta | undefined
        const opening = !!meta && 'range' in meta && !!meta.range
        const next = meta
          ? { ...value, ...meta, opened: value.opened + Number(opening) }
          : value
        if (!next.range || !tr.docChanged) return next

        const mapping = positionMapping(tr)
        const from = mapping.map(next.range.from, 1)
        const to = mapping.map(next.range.to, -1)
        return { ...next, range: from < to ? { from, to } : null }
      },
    },
    props: {
      decorations(state): DecorationSet {
        const range = getAskAiRange(state)
        if (!range) return DecorationSet.empty

        return DecorationSet.create(state.doc, [
          Decoration.inline(range.from, range.to, { class: 'ask-ai-range' }),
        ])
      },
    },
  })

const setMeta =
  (meta: AskAiMeta): Command =>
  (state, dispatch) => {
    dispatch?.(state.tr.setMeta(askAiKey, meta).setMeta('addToHistory', false))
    return true
  }

export const getAskAiRange = (state: EditorState): Range | null =>
  askAiKey.getState(state)?.range ?? null

export const getAskAiConfig = (state: EditorState): AskAiConfig =>
  askAiKey.getState(state)?.config ?? {}

export const setAskAiConfig =
  (config: AskAiConfig): Command =>
  (state, dispatch) => {
    if (isEqual(getAskAiConfig(state), config)) return false
    return setMeta({ config })(state, dispatch)
  }

export const openAskAi = (): Command => (state, dispatch) => {
  const { from, to, empty } = state.selection
  if (empty || !getAskAiConfig(state).transform) return false
  return setMeta({ range: { from, to } })(state, dispatch)
}

export const closeAskAi = (): Command => (state, dispatch) => {
  if (!getAskAiRange(state)) return false
  return setMeta({ range: null })(state, dispatch)
}

export const insertAiResult =
  (html: string, replace: boolean): Command =>
  (state, dispatch) => {
    const range = getAskAiRange(state)
    if (!html || !range) return false
    if (!dispatch) return true

    const { body } = new window.DOMParser().parseFromString(html, 'text/html')
    const slice = DOMParser.fromSchema(state.schema).parseSlice(body)

    const from = replace ? range.from : range.to
    const tr = state.tr.replaceRange(from, range.to, slice)
    const end = tr.mapping.map(range.to)

    dispatch(
      tr
        .setSelection(TextSelection.near(tr.doc.resolve(end), -1))
        .setMeta(askAiKey, { range: null })
        .scrollIntoView(),
    )
    return true
  }

const rangeHtml = (state: EditorState, range: Range): string =>
  serialize(state.schema, state.doc.slice(range.from, range.to).content)

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1.5)};
  max-width: calc(100vw - ${grid(8)});
  outline: none;
  width: ${grid(80)};
`

const Header = styled.div`
  align-items: center;
  display: flex;
  font-size: ${th('fontSizeBase')};
  justify-content: space-between;
`

const ResultBox = styled.div`
  border: 1px solid ${th('colorBorder')};
  border-radius: ${th('borderRadius')};
  max-height: ${grid(60)};
  overflow-y: auto;
  padding: ${grid(1)};
`

const Prompts = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${grid(0.5)};
`

const AskAiPanel = ({ range }: { range: Range }): ReactNode => {
  const { view, state } = useWax()
  const resultRef = useRef<HTMLDivElement>(null)
  const promptRef = useRef<InputRef>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState('')
  const [lastPrompt, setLastPrompt] = useState('')

  const {
    transform,
    freeTextPrompts = true,
    customPrompts = [],
  } = getAskAiConfig(state)

  useEffect(() => {
    if (freeTextPrompts) promptRef.current?.focus()
    else panelRef.current?.focus()
  }, [freeTextPrompts])

  const run = (command: Command): void => {
    if (!view) return
    command(view.state, view.dispatch)
    view.focus()
  }

  const submit = async (text: string): Promise<void> => {
    if (!text.trim() || !transform || loading) return
    setLoading(true)
    setLastPrompt(text)

    try {
      setResult(
        await transform({
          prompt: text,
          selection: rangeHtml(state, range),
          previousAnswer: resultRef.current?.textContent || undefined,
        }),
      )
    } catch (error) {
      setResult(String(error))
    } finally {
      setLoading(false)
    }
  }

  const canSend = !loading && prompt.trim().length >= 2

  const sendPrompt = (): void => {
    if (!canSend) return
    setPrompt('')
    submit(prompt)
  }

  const insert = (replace: boolean): void =>
    run(insertAiResult(resultRef.current?.innerHTML ?? '', replace))

  const close = (): void => run(closeAskAi())

  return (
    <Panel
      onKeyDown={(event): void => {
        if (event.key === 'Escape') close()
      }}
      ref={panelRef}
      tabIndex={-1}
    >
      <Header>
        <span>
          <Ai /> AI assistant
        </span>
        <Button
          aria-label="Close"
          icon={<Close />}
          onClick={close}
          size="small"
          type="text"
        />
      </Header>
      {result ? (
        <>
          <ResultBox
            contentEditable
            dangerouslySetInnerHTML={{ __html: sanitize(result) }}
            ref={resultRef}
            suppressContentEditableWarning
          />
          <ButtonGroup justify="right">
            <Button
              aria-label="Copy"
              icon={<Copy />}
              onClick={(): void => {
                navigator.clipboard.writeText(
                  resultRef.current?.textContent ?? '',
                )
              }}
              size="small"
              title="Copy"
            />
            <Button
              aria-label="Try again"
              disabled={loading}
              icon={<Redo />}
              onClick={(): void => {
                submit(`Try this again: ${lastPrompt}`)
              }}
              size="small"
              title="Try again"
            />
            <Button
              aria-label="Discard"
              icon={<Delete />}
              onClick={(): void => setResult('')}
              size="small"
              title="Discard"
            />
            <Button onClick={(): void => insert(false)} size="small">
              Insert
            </Button>
            <Button
              onClick={(): void => insert(true)}
              size="small"
              type="primary"
            >
              Replace selection
            </Button>
          </ButtonGroup>
        </>
      ) : null}
      {customPrompts.length ? (
        <Prompts>
          {customPrompts.map(custom => (
            <Button
              disabled={loading}
              key={custom}
              onClick={(): void => {
                submit(custom)
              }}
              size="small"
            >
              {custom}
            </Button>
          ))}
        </Prompts>
      ) : null}
      <Input
        aria-label="Prompt"
        disabled={!freeTextPrompts}
        onChange={(event): void => setPrompt(event.target.value)}
        onPressEnter={sendPrompt}
        placeholder={
          freeTextPrompts
            ? 'How can I help you? Type your prompt here.'
            : 'Free text prompts are turned off'
        }
        ref={promptRef}
        suffix={
          <Button
            aria-label="Send"
            disabled={!canSend && !loading}
            icon={<Send />}
            loading={loading}
            onClick={sendPrompt}
            size="small"
            type="text"
          />
        }
        value={prompt}
      />
    </Panel>
  )
}

const AskAiOverlay = (): ReactNode => {
  const { state } = useWax()
  const range = getAskAiRange(state)
  if (!range) return null
  const opened = askAiKey.getState(state)?.opened

  return (
    <Overlay
      from={range.from}
      label="AI assistant"
      placement={['bottomLeft', 'topLeft']}
      to={range.to}
    >
      <AskAiPanel key={opened} range={range} />
    </Overlay>
  )
}

const askAiAction: SelectionAction = {
  label: 'Ask AI',
  icon: <Ai />,
  run: openAskAi(),
  focusEditor: false,
}

const styles = css`
  :where(&) .ask-ai-range {
    background-color: color-mix(
      in srgb,
      ${th('colorPrimary')} 20%,
      transparent
    );
  }
`

const askAi = (config: AskAiConfig = {}): WaxFeature => ({
  name: 'askAi',
  excludeFromNestedViews: true,
  styles,
  overlay: AskAiOverlay,
  selectionActions: [askAiAction],
  shortcuts: { 'Mod-Alt-i': openAskAi() },
  sync: setAskAiConfig(config),
  plugins: () => ({ askAi: askAiPlugin(config) }),
})

export default askAi
