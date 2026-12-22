import { useId, useState, type ReactNode } from 'react'
import { Input } from 'antd'
import { chainCommands } from 'prosemirror-commands'
import type { DOMOutputSpec, Node, NodeSpec } from 'prosemirror-model'
import {
  NodeSelection,
  Plugin,
  TextSelection,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { grid, th } from '@coko/client'
import styled, { css } from 'styled-components'

import Button from '../../shared/Button'
import Switch from '../../shared/Switch'
import { canInsert, parseTracks } from './helpers'
import { Overlay, useWax, type WaxFeature } from '../editor'

// #region nodes
const figureNode = (tracked: boolean): NodeSpec => ({
  attrs: tracked
    ? {
        id: { default: '' },
        track: { default: [] },
        group: { default: '' },
        viewid: { default: '' },
      }
    : {},
  content: 'image* figcaption{0,1}',
  group: 'block',
  selectable: true,
  isolating: true,
  allowGapCursor: false,
  marks: '',
  parseDOM: [
    {
      tag: 'figure',
      ...(tracked
        ? {
            getAttrs: (dom: HTMLElement): Record<string, unknown> => ({
              id: dom.dataset.id,
              track: parseTracks(dom.dataset.track),
              group: dom.dataset.group,
              viewid: dom.dataset.viewid,
            }),
          }
        : {}),
    },
  ],
  toDOM(node): DOMOutputSpec {
    const attrs = {}
    if (node.attrs.track?.length) {
      attrs['data-id'] = node.attrs.id
      attrs['data-track'] = JSON.stringify(node.attrs.track)
      attrs['data-group'] = node.attrs.group
      attrs['data-viewid'] = node.attrs.viewid
    }
    return ['figure', attrs, 0]
  },
})

const imageNode: NodeSpec = {
  attrs: {
    src: {},
    alt: { default: '' },
    title: { default: null },
    fileid: { default: null },
  },
  group: 'figure',
  draggable: false,
  parseDOM: [
    {
      tag: 'img[src]',
      getAttrs: (dom: HTMLElement) => ({
        src: dom.getAttribute('src'),
        title: dom.getAttribute('title'),
        alt: dom.getAttribute('alt'),
        fileid: dom.dataset.fileid,
      }),
    },
  ],
  toDOM: node => {
    const { src, alt, title, fileid } = node.attrs

    return ['img', { src, alt, title, 'data-fileid': fileid }]
  },
}

const figureCaptionNode: NodeSpec = {
  content: 'inline*',
  group: 'figure',
  draggable: false,
  parseDOM: [{ tag: 'figcaption' }],
  toDOM: () => ['figcaption', 0],
}
// #endregion nodes

export const canInsertImage = (state: EditorState): boolean =>
  canInsert(state.schema.nodes.figure)(state)

type SelectedImage = {
  pos: number
  alt: string
}

const getSelectedImage = (state: EditorState): SelectedImage | null => {
  const { selection } = state
  if (!(selection instanceof NodeSelection)) return null

  const { node, from } = selection
  if (node.type.name === 'image')
    return { pos: from, alt: node.attrs.alt ?? '' }

  const image = node.type.name === 'figure' ? node.firstChild : null
  if (image?.type.name !== 'image') return null

  return { pos: from + 1, alt: image.attrs.alt ?? '' }
}

const setImageAlt =
  (alt: string): Command =>
  (state, dispatch) => {
    const image = getSelectedImage(state)
    if (!image) return false

    dispatch?.(state.tr.setNodeAttribute(image.pos, 'alt', alt))
    return true
  }

const captionedFigure = (state: EditorState, image: Node): Node => {
  const { figure, figcaption } = state.schema.nodes
  return figure.create(null, [image, figcaption.create()])
}

type FigurePosition = { node: Node; pos: number }

const findFigure = (state: EditorState): FigurePosition | null => {
  const { selection } = state

  if (
    selection instanceof NodeSelection &&
    selection.node.type.name === 'figure'
  )
    return { node: selection.node, pos: selection.from }

  const { $from } = selection

  for (let d = $from.depth; d > 0; d -= 1) {
    if ($from.node(d).type.name === 'figure')
      return { node: $from.node(d), pos: $from.before(d) }
  }

  return null
}

const addFigureCaption: Command = (state, dispatch) => {
  const figure = findFigure(state)
  if (!figure || figure.node.lastChild?.type.name === 'figcaption') return false

  const end = figure.pos + figure.node.nodeSize - 1
  dispatch?.(state.tr.insert(end, state.schema.nodes.figcaption.create()))
  return true
}

const hasFigureCaption = (state: EditorState): boolean =>
  findFigure(state)?.node.lastChild?.type.name === 'figcaption'

const removeFigureCaption: Command = (state, dispatch) => {
  const figure = findFigure(state)
  if (!figure || !hasFigureCaption(state)) return false
  if (!dispatch) return true

  const end = figure.pos + figure.node.nodeSize - 1
  const caption = figure.node.lastChild
  const tr = state.tr.delete(end - caption.nodeSize, end)

  dispatch(tr.setSelection(NodeSelection.create(tr.doc, figure.pos + 1)))
  return true
}

export type AssetFile = {
  id?: string
  source?: string
  url?: string
  alt?: string
  name?: string
}

export const insertAssetImages =
  (files: AssetFile[]): Command =>
  (state, dispatch) => {
    const images = files.filter(file => file.source || file.url)
    if (!images.length) return false
    if (!dispatch) return true

    let { tr } = state

    images.forEach(file => {
      tr = tr.replaceSelectionWith(
        captionedFigure(
          state,
          state.schema.nodes.image.create({
            src: file.source || file.url,
            alt: file.alt || file.name || '',
            fileid: file.id,
          }),
        ),
      )
    })

    dispatch(tr)
    return true
  }

const isCopyOrCut = (event: KeyboardEvent): boolean =>
  (event.ctrlKey || event.metaKey) &&
  ['c', 'x'].includes(event.key.toLowerCase())

const selectFigureOnCopy = (): Plugin =>
  new Plugin({
    props: {
      handleKeyDown: (view, event): boolean => {
        const { selection } = view.state

        if (
          isCopyOrCut(event) &&
          selection instanceof NodeSelection &&
          selection.node.type.name === 'image'
        ) {
          view.dispatch(
            view.state.tr.setSelection(
              NodeSelection.create(view.state.doc, selection.$from.before()),
            ),
          )
        }

        return false
      },
    },
  })

const figureFocus = (): Plugin =>
  new Plugin({
    props: {
      decorations: (state): DecorationSet | null => {
        const figure = findFigure(state)
        if (!figure) return null

        return DecorationSet.create(state.doc, [
          Decoration.node(figure.pos, figure.pos + figure.node.nodeSize, {
            class: 'figure-focused',
          }),
        ])
      },
    },
  })

const removeFigureOnTyping = (): Plugin =>
  new Plugin({
    props: {
      handleTextInput(view, from, to, text): boolean {
        const { state, dispatch } = view
        const { selection } = state

        if (
          selection instanceof NodeSelection &&
          selection.node.type.name === 'image'
        ) {
          const $pos = state.doc.resolve(selection.from)

          for (let { depth } = $pos; depth >= 0; depth -= 1) {
            const node = $pos.node(depth)

            if (node.type.name === 'figure') {
              const figureStart = $pos.before(depth)
              const figureEnd = $pos.after(depth)

              const tr = state.tr.replaceRangeWith(
                figureStart,
                figureEnd,
                state.schema.text(text),
              )

              tr.setSelection(
                TextSelection.create(tr.doc, figureStart + text.length + 1),
              )

              dispatch(tr)
              return true
            }
          }
        }

        return false
      },
    },
  })

const exitCaption: Command = (state, dispatch) => {
  const { $from } = state.selection
  if ($from.parent.type.name !== 'figcaption') return false

  const after = $from.after($from.depth - 1)
  const paragraph = state.schema.nodes.paragraph.create()
  const $after = state.doc.resolve(after)

  if (
    !$after.parent.canReplaceWith(
      $after.index(),
      $after.index(),
      paragraph.type,
    )
  )
    return true

  if (dispatch) {
    const tr = state.tr.insert(after, paragraph)
    dispatch(
      tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView(),
    )
  }

  return true
}

const selectImageFromCaption: Command = (state, dispatch) => {
  const { selection } = state
  const { $from } = selection

  if (
    !selection.empty ||
    $from.parent.type.name !== 'figcaption' ||
    $from.parentOffset !== 0
  )
    return false

  const captionPos = $from.before()
  const image = state.doc.resolve(captionPos).nodeBefore
  if (image?.type.name !== 'image') return false

  if ($from.parent.content.size === 0)
    return removeFigureCaption(state, dispatch)

  const imagePos = captionPos - image.nodeSize
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, imagePos)))
  return true
}

const deleteFigure: Command = (state, dispatch) => {
  const { selection } = state

  if (
    !(selection instanceof NodeSelection) ||
    selection.node.type.name !== 'image'
  )
    return false

  const { $from } = selection
  dispatch?.(state.tr.delete($from.before(), $from.after()).scrollIntoView())
  return true
}

const imageEnter: Command = (state, dispatch) => {
  if (exitCaption(state, dispatch)) return true

  const { $from, to } = state.selection

  const selected = (state.selection as NodeSelection).node

  if (selected && selected.type.name === 'image') {
    const pos = $from.before($from.sharedDepth(to))
    dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, pos)))
    return true
  }

  return false
}

// #region overlay
const AltTextForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${grid(0.5)};
`

const AltTextLabel = styled.label`
  font-size: ${th('fontSizeBaseSmall')};
  font-weight: bold;
`

const AltTextRow = styled.div`
  display: flex;
  gap: ${grid(1)};
`

const AltTextEditor = ({ initial }: { initial: string }): ReactNode => {
  const { view } = useWax()
  const [alt, setAlt] = useState(initial)
  const id = useId()

  return (
    <AltTextForm
      onSubmit={(event): void => {
        event.preventDefault()
        if (!view) return
        setImageAlt(alt)(view.state, view.dispatch)
        view.focus()
      }}
    >
      <AltTextLabel htmlFor={id}>Alternative text</AltTextLabel>
      <AltTextRow>
        <Input
          id={id}
          onChange={(event): void => setAlt(event.target.value)}
          placeholder="Describe the image"
          value={alt}
        />
        <Button htmlType="submit" type="primary">
          Save
        </Button>
      </AltTextRow>
    </AltTextForm>
  )
}

const OverlayContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
`

const CaptionSwitch = (): ReactNode => {
  const { view, state } = useWax()
  const captioned = hasFigureCaption(state)
  const command = captioned ? removeFigureCaption : addFigureCaption

  return (
    <Switch
      aria-label="Caption"
      checked={captioned}
      checkedChildren="Caption"
      onChange={(): void => {
        if (!view) return
        command(view.state, view.dispatch)
        view.focus()
      }}
      unCheckedChildren="Caption"
    />
  )
}

const ImageOverlay = (): ReactNode => {
  const { state } = useWax()
  const image = getSelectedImage(state)
  if (!image) return null

  return (
    <Overlay
      from={image.pos}
      label="Image"
      placement={['right', 'left', 'bottom', 'top']}
      to={image.pos + 1}
    >
      <OverlayContent>
        <AltTextEditor initial={image.alt} key={`${image.pos}:${image.alt}`} />
        <CaptionSwitch key={image.pos} />
      </OverlayContent>
    </Overlay>
  )
}
// #endregion ovelay

const styles = css`
  :where(&) {
    counter-set: figure 0;
  }

  :where(&) figure {
    border-radius: ${th('borderRadius')};
    counter-increment: figure;
    display: flex;
    flex-direction: column;
    margin: 0;
    max-width: 100%;
    outline: 2px solid transparent;
    overflow-wrap: anywhere;
    padding: ${grid(4)};
    transition: outline-color 0.2s ease;
    width: fit-content;
  }

  :where(&) figure::after {
    content: 'Figure ' counter(figure);
    font-family: ${th('fontInterface')};
    font-size: ${th('fontSizeBaseSmall')};
    font-weight: bold;
    margin-top: ${grid(1)};
    order: 1;
  }

  :where(&) figure img {
    cursor: default;
    max-width: 100%;
  }

  :where(&) figure img.ProseMirror-selectednode {
    outline: none;
  }

  :where(&.ProseMirror-focused) figure.figure-focused,
  :where(&) figure.figure-focused.ProseMirror-selectednode,
  :where(&) figure.figure-focused:has(img.ProseMirror-selectednode) {
    outline-color: ${th('colorPrimary')};
  }

  :where(&) figure:not(:has(img)) {
    width: auto;
  }

  :where(&) figcaption {
    contain: inline-size;
    font-size: ${th('fontSizeBaseSmall')};
    order: 2;
  }

  :where(&) figcaption:has(> br:only-child)::before {
    color: ${th('colorTextPlaceholder')};
    content: 'Caption';
    float: left;
    height: 0;
    pointer-events: none;
  }
`

const images: WaxFeature = {
  name: 'images',
  styles,
  overlay: ImageOverlay,
  nodes: ({ tracked }) => ({
    figure: figureNode(tracked),
    figcaption: figureCaptionNode,
    image: imageNode,
  }),
  shortcuts: {
    Enter: imageEnter,
    Backspace: chainCommands(deleteFigure, selectImageFromCaption),
    Delete: deleteFigure,
  },
  plugins: () => ({
    selectFigureOnCopy: selectFigureOnCopy(),
    removeFigureOnTyping: removeFigureOnTyping(),
    figureFocus: figureFocus(),
  }),
}

export default images
