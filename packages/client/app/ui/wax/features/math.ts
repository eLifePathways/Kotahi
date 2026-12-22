import {
  chainCommands,
  deleteSelection,
  newlineInCode,
} from 'prosemirror-commands'
import { InputRule } from 'prosemirror-inputrules'
import { keymap } from 'prosemirror-keymap'
import type { Node, NodeSpec, NodeType } from 'prosemirror-model'
import {
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  Selection,
  TextSelection,
  type Command,
  type Transaction,
} from 'prosemirror-state'
import {
  Decoration,
  DecorationSet,
  EditorView,
  type NodeView,
} from 'prosemirror-view'
import { mathjax } from 'mathjax-full/js/mathjax'
import { TeX } from 'mathjax-full/js/input/tex.js'
import { SVG } from 'mathjax-full/js/output/svg'
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js'
import { RegisterHTMLHandler as registerHTMLHandler } from 'mathjax-full/js/handlers/html'
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js'
import { grid, th } from '@coko/client'
import { css } from 'styled-components'

import { bareNestedView, type NestedView, type WaxFeature } from '../editor'

/**
 * A ProseMirror command for determining whether to exit a math node, based on
 * specific conditions.
 *
 * @param outerView The main ProseMirror EditorView containing this math node.
 * @param dir Used to indicate desired cursor position upon closing a math node.
 *     When set to -1, cursor will be placed BEFORE the math node.
 *     When set to +1, cursor will be placed AFTER the math node.
 * @param requireOnBorder When TRUE, only exit when the cursor is at the edge
 *    of the math node in the direction of `dir`.
 * @param requireEmptySelection When TRUE, only exit the math node when the
 *    (inner) selection is empty.
 * @returns A new ProseMirror command based on the input configuration.
 */
const collapseMathCmd =
  (
    outerView: EditorView,
    dir: number,
    requireOnBorder: boolean,
    requireEmptySelection = true,
  ): Command =>
  (innerState, dispatch) => {
    // get selection info
    const outerState = outerView.state
    const { to: outerTo, from: outerFrom } = outerState.selection
    const { to: innerTo, from: innerFrom } = innerState.selection
    // only exit math node when selection is empty
    if (requireEmptySelection && innerTo !== innerFrom) {
      return false
    }
    const currentPos = dir > 0 ? innerTo : innerFrom
    // when requireOnBorder is TRUE, collapse only when cursor
    // is about to leave the bounds of the math node
    if (requireOnBorder) {
      // (subtract two from nodeSize to account for start and end tokens)
      const nodeSize = innerState.doc.nodeSize - 2
      // early return if exit conditions not met
      if (dir > 0 && currentPos < nodeSize) {
        return false
      }
      if (dir < 0 && currentPos > 0) {
        return false
      }
    }
    // all exit conditions met, so close the math node by moving the cursor outside
    // set outer selection to be outside of the nodeview
    const $target = outerState.doc.resolve(dir > 0 ? outerTo : outerFrom)
    const target = $target.parent.inlineContent
      ? TextSelection.create(outerState.doc, $target.pos)
      : Selection.findFrom($target, dir, true)
    if (!target) return true

    if (dispatch) {
      outerView.dispatch(outerState.tr.setSelection(target))
      // must return focus to the outer view, otherwise no cursor will appear
      outerView.focus()
    }
    return true
  }

const exitVertically =
  (outerView: EditorView, dir: number): Command =>
  (innerState, dispatch) => {
    const { doc, selection } = innerState
    const lines =
      dir < 0
        ? doc.textBetween(0, selection.from, '\n')
        : doc.textBetween(selection.to, doc.content.size, '\n')
    if (lines.includes('\n')) return false

    return collapseMathCmd(outerView, dir, false, false)(innerState, dispatch)
  }

//
//  Create DOM adaptor and register it for HTML documents
//
const packages = AllPackages.sort().join(', ')
const adaptor = liteAdaptor()
registerHTMLHandler(adaptor)
const tex = new TeX({
  packages: packages.split(/\s*,\s*/),
  formatError: (_jax: unknown, error: Error): never => {
    throw error
  },
})
const svg = new SVG({ fontCache: 'none' })
const html = mathjax.document('', { InputJax: tex, OutputJax: svg })

type MathPluginState = {
  prevCursorPos: number
}

// uniquely identifies the prosemirror-math plugin
const MATH_PLUGIN_KEY = new PluginKey<MathPluginState>('prosemirror-math')

class MathView implements NodeView {
  dom: HTMLElement

  private node: Node
  private outerView: EditorView
  private getPos: () => number
  private isEditing = false
  private openAtEnd = false
  private mathRenderElt: HTMLElement
  private mathSrcElt: HTMLElement
  private nested: NestedView | undefined

  // == Lifecycle ===================================== //
  constructor(node: Node, view: EditorView, getPos: () => number) {
    // store arguments
    this.node = node
    this.outerView = view
    this.getPos = getPos
    // create dom representation of nodeview
    this.dom = document.createElement(node.type.name.replace('_', '-'))
    this.dom.classList.add('math-node')
    this.mathRenderElt = document.createElement('span')
    this.mathRenderElt.classList.add('math-render')
    this.mathRenderElt.addEventListener('mousedown', event => {
      event.preventDefault()
      this.openAtEnd = true
      const { selection } = this.outerView.state

      if (
        selection instanceof NodeSelection &&
        selection.from === this.getPos()
      ) {
        if (!this.isEditing) this.openEditor()
        this.openAtEnd = false
        return
      }

      this.outerView.dispatch(
        this.outerView.state.tr.setSelection(
          NodeSelection.create(this.outerView.state.doc, this.getPos()),
        ),
      )
    })
    this.dom.appendChild(this.mathRenderElt)
    this.mathSrcElt = document.createElement('span')
    this.mathSrcElt.classList.add('math-src')
    this.dom.appendChild(this.mathSrcElt)
    // render initial content
    this.renderMath()
  }

  destroy(): void {
    // close the inner editor without rendering
    this.closeEditor(false)
  }

  // == Updates ======================================= //
  update(node: Node): boolean {
    if (!node.sameMarkup(this.node)) return false
    this.node = node
    this.nested?.sync(node)
    if (!this.isEditing) {
      this.renderMath()
    }
    return true
  }

  // == Events ===================================== //
  selectNode(): void {
    this.dom.classList.add('ProseMirror-selectednode')
    if (!this.isEditing) {
      this.openEditor()
    }
  }

  deselectNode(): void {
    this.dom.classList.remove('ProseMirror-selectednode')
    if (this.isEditing) {
      this.closeEditor()
    }
  }

  stopEvent(event: Event): boolean {
    const target = event.target as globalThis.Node | null
    if (!target) return false

    if (event.type.startsWith('mouse') && this.mathRenderElt.contains(target))
      return true

    return this.nested !== undefined && this.nested.view.dom.contains(target)
  }

  ignoreMutation(): boolean {
    return true
  }

  // == Rendering ===================================== //
  renderMath(): void {
    const texString = this.node.textContent.trim()
    // empty math?
    if (texString.length < 1) {
      this.dom.classList.add('empty-math')
      this.mathRenderElt.classList.remove('parse-error')
      this.mathRenderElt.removeAttribute('title')
      this.mathRenderElt.style.verticalAlign = ''
      // clear rendered math, since this node is in an invalid state
      while (this.mathRenderElt.firstChild) {
        this.mathRenderElt.firstChild.remove()
      }
      // do not render empty math
      return
    }

    this.dom.classList.remove('empty-math')

    try {
      const rendered = html.convert(texString, {
        display: this.node.type.name === 'math_display',
        em: 16,
        ex: 8,
        containerWidth: 700,
      })

      this.mathRenderElt.innerHTML = adaptor.innerHTML(rendered)
      this.mathRenderElt.classList.remove('parse-error')
      this.mathRenderElt.removeAttribute('title')
      this.mathRenderElt.style.verticalAlign =
        this.mathRenderElt.querySelector('svg')?.style.verticalAlign ?? ''
    } catch (error) {
      this.mathRenderElt.style.verticalAlign = ''
      this.mathRenderElt.textContent = texString
      this.mathRenderElt.classList.add('parse-error')
      this.mathRenderElt.title = (error as Error).message
    }
  }

  // == Inner Editor ================================== //
  openEditor(): void {
    if (this.nested) {
      throw Error('inner view should not exist!')
    }
    this.dom.classList.add('math-editing')
    this.nested = bareNestedView({
      outer: this.outerView,
      place: this.mathSrcElt,
      node: this.node,
      contentStart: () => this.getPos() + 1,
      plugins: [
        keymap({
          Tab: (state, dispatch) => {
            if (dispatch) {
              dispatch(state.tr.insertText('\t'))
            }
            return true
          },
          Backspace: chainCommands(deleteSelection, state => {
            // default backspace behavior for non-empty selections
            if (!state.selection.empty) {
              return false
            }
            // default backspace behavior when math node is non-empty
            if (this.node.textContent.length > 0) {
              return false
            }
            // otherwise, we want to delete the empty math node and focus the outer view
            deleteSelection(this.outerView.state, this.outerView.dispatch)
            this.outerView.focus()
            return true
          }),
          'Ctrl-Backspace': () => {
            // delete math node and focus the outer view
            deleteSelection(this.outerView.state, this.outerView.dispatch)
            this.outerView.focus()
            return true
          },
          Enter: chainCommands(
            newlineInCode,
            collapseMathCmd(this.outerView, +1, false),
          ),
          'Ctrl-Enter': collapseMathCmd(this.outerView, +1, false),
          ArrowLeft: collapseMathCmd(this.outerView, -1, true),
          ArrowRight: collapseMathCmd(this.outerView, +1, true),
          ArrowUp: exitVertically(this.outerView, -1),
          ArrowDown: exitVertically(this.outerView, +1),
        }),
      ],
      handleDOMEvents: {
        blur: (_view, event): boolean => {
          const next = (event as FocusEvent).relatedTarget as globalThis.Node
          if (next && this.outerView.dom.contains(next)) return false

          setTimeout(() => {
            if (this.nested && !this.nested.view.hasFocus()) this.closeEditor()
          })

          return false
        },
      },
    })
    // focus element
    const innerView = this.nested.view
    const innerState = innerView.state
    innerView.focus()
    // request outer cursor position before math node was selected
    const prevCursorPos =
      MATH_PLUGIN_KEY.getState(this.outerView.state)?.prevCursorPos ?? 0
    // compute position that cursor should appear within the expanded math node
    const atEnd = this.openAtEnd || prevCursorPos > this.getPos()
    this.openAtEnd = false
    const innerPos = atEnd ? this.node.nodeSize - 2 : 0
    innerView.dispatch(
      innerState.tr.setSelection(
        TextSelection.create(innerState.doc, innerPos),
      ),
    )
    this.isEditing = true
  }

  /**
   * Called when the inner ProseMirror editor should close.
   *
   * @param render Optionally update the rendered math after closing. (which
   *    is generally what we want to do, since the user is done editing!)
   */
  closeEditor(render = true): void {
    if (this.nested) {
      this.nested.destroy()
      this.nested = undefined
    }
    if (render) {
      this.renderMath()
    }
    this.isEditing = false
    this.dom.classList.remove('math-editing')
  }
}

/**
 * A node view constructor for both math node types, suitable for passing as a
 * field in `EditorProps.nodeViews`.
 * @see https://prosemirror.net/docs/ref/#view.EditorProps.nodeViews
 */
const createMathView = (
  node: Node,
  view: EditorView,
  getPos: () => number,
): MathView => new MathView(node, view, getPos)

const mathPlugin = new Plugin<MathPluginState>({
  key: MATH_PLUGIN_KEY,
  state: {
    init: (): MathPluginState => ({
      prevCursorPos: 0,
    }),
    apply: (tr, value, oldState): MathPluginState => ({
      prevCursorPos: tr.selectionSet
        ? oldState.selection.from
        : tr.mapping.map(value.prevCursorPos),
    }),
  },
  props: {
    nodeViews: {
      math_inline: createMathView,
      math_display: createMathView,
    },
  },
})

const mathSelect = new PluginKey<DecorationSet>('mathSelect')

/**
 * Uses the selection to determine which math-select decorations
 * should be applied to the given document.
 * @param arg Should be either a Transaction or an EditorState,
 *     although any object with `selection` and `doc` will work.
 */
const checkSelection = (arg: EditorState | Transaction): DecorationSet => {
  const { selection, doc } = arg
  if (selection.empty || selection instanceof NodeSelection)
    return DecorationSet.empty

  const decorations: Decoration[] = []

  doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (!node.type.name.startsWith('math_')) return true

    decorations.push(
      Decoration.node(pos, pos + node.nodeSize, { class: 'math-select' }),
    )
    return false
  })

  return DecorationSet.create(doc, decorations)
}

/**
 * The browser doesn't paint its selection highlight over rendered (SVG) math,
 * so this plugin marks selected math nodes with a `math-select` class, which
 * the feature styles highlight like selected text.
 */
const mathSelectPlugin: Plugin<DecorationSet> = new Plugin<DecorationSet>({
  key: mathSelect,
  state: {
    init: (config, partialState): DecorationSet => checkSelection(partialState),
    apply: (tr, oldState): DecorationSet => {
      if (!tr.selectionSet) return oldState.map(tr.mapping, tr.doc)
      return checkSelection(tr)
    },
  },
  props: {
    decorations: (state): DecorationSet => mathSelectPlugin.getState(state),
  },
  view: (view): { destroy: () => void } => {
    const update = (): void => {
      view.dom.classList.toggle(
        'math-window-inactive',
        !document.hasFocus() && view.dom === document.activeElement,
      )
    }

    window.addEventListener('blur', update)
    window.addEventListener('focus', update)

    return {
      destroy: (): void => {
        window.removeEventListener('blur', update)
        window.removeEventListener('focus', update)
      },
    }
  },
})

const mathDisplayNode: NodeSpec = {
  group: 'block math',
  content: 'text*',
  atom: true,
  code: true,
  toDOM: () => ['math-display', { class: 'math-node' }, 0],
  parseDOM: [{ tag: 'math-display' }],
}

const mathInlineNode: NodeSpec = {
  group: 'inline math',
  content: 'text*',
  inline: true,
  atom: true,
  toDOM: () => ['math-inline', { class: 'math-node' }, 0],
  parseDOM: [{ tag: 'math-inline' }],
}

const blockRule = (pattern: RegExp, nodeType: NodeType): InputRule =>
  new InputRule(pattern, (state, match, start, end) => {
    const $start = state.doc.resolve(start)

    if (
      !$start
        .node(-1)
        .canReplaceWith($start.index(-1), $start.indexAfter(-1), nodeType)
    )
      return null

    const tr = state.tr.delete(start, end).setBlockType(start, start, nodeType)

    return tr.setSelection(
      NodeSelection.create(tr.doc, tr.mapping.map($start.pos - 1)),
    )
  })

const inlineRule = (pattern: RegExp, nodeType: NodeType): InputRule =>
  new InputRule(pattern, (state, match, start, end) => {
    const $start = state.doc.resolve(start)
    const $end = state.doc.resolve(end)

    if (!$start.parent.canReplaceWith($start.index(), $end.index(), nodeType))
      return null

    return state.tr.replaceRangeWith(
      start,
      end,
      nodeType.create(undefined, nodeType.schema.text(match[1])),
    )
  })

const openWithLastCharDeleted = (
  state: EditorState,
  node: Node,
  end: number,
): Transaction => {
  const start = end - node.nodeSize
  const { tr } = state
  if (node.content.size > 0) tr.delete(end - 2, end - 1)
  return tr.setSelection(NodeSelection.create(tr.doc, start))
}

const mathBackspace: Command = (state, dispatch) => {
  const { selection } = state
  if (!selection.empty) return false

  const { $from } = selection
  const { nodeBefore } = $from

  if (nodeBefore?.type.name === 'math_inline') {
    dispatch?.(openWithLastCharDeleted(state, nodeBefore, $from.pos))
    return true
  }

  if ($from.parentOffset === 0 && $from.depth > 0) {
    const blockStart = $from.before()
    const blockBefore = state.doc.resolve(blockStart).nodeBefore

    if (blockBefore?.type.name === 'math_display') {
      dispatch?.(openWithLastCharDeleted(state, blockBefore, blockStart))
      return true
    }
  }

  return false
}

const styles = css`
  :where(&) .math-node {
    min-height: 1em;
    min-width: 1em;
  }

  :where(&) .math-node.ProseMirror-selectednode {
    outline: none;
  }

  :where(&) .math-node .math-render {
    cursor: pointer;
  }

  :where(&) .math-node.empty-math .math-render::before {
    color: ${th('colorError')};
    content: '[empty equation]';
    font-family: ${th('fontInterface')};
    font-style: italic;
  }

  :where(&) .math-node .math-render.parse-error {
    border-bottom: 2px solid ${th('colorError')};
    color: ${th('colorError')};
    font-family: ${th('fontMonospace')};
    overflow-wrap: anywhere;
    white-space: normal;
  }

  :where(&) .math-node .math-src {
    display: none;
    tab-size: 4;
  }

  :where(&) .math-node .math-src .ProseMirror {
    background: transparent;
    caret-color: auto;
    color: ${th('colorText')};
    font-family: ${th('fontMonospace')};
    font-size: inherit;
    outline: none;
  }

  :where(&) .math-node .math-src .ProseMirror::selection,
  :where(&) .math-node .math-src .ProseMirror *::selection {
    background: var(--wax-selection-bg, Highlight);
    color: var(--wax-selection-fg, HighlightText);
  }

  :where(&) .math-node.math-editing .math-render {
    display: none;
  }

  :where(&) .math-node.math-editing .math-src {
    background: ${th('colorFurniture')};
    border-radius: ${th('borderRadius')};
    box-shadow: 0 0 0 1px ${th('colorPrimary')};
    padding: 0 ${grid(0.5)};
  }

  :where(&) math-inline {
    display: inline-block;
    max-width: 100%;
    white-space: nowrap;
  }

  :where(&) math-inline .math-render {
    display: inline-block;
    max-width: 100%;
  }

  :where(&) math-inline .math-render:has(> svg) {
    line-height: 0;
    overflow: auto hidden;
  }

  :where(&) math-inline.math-editing .math-src {
    display: inline-flex;
  }

  :where(&) math-display {
    display: block;
    margin: ${grid(4)} 0;
  }

  :where(&) math-display .math-render {
    display: block;
    overflow-x: auto;
    text-align: center;
  }

  :where(&) math-display.math-editing .math-src {
    display: flex;
  }

  :where(&) math-display .math-src .ProseMirror {
    width: 100%;
  }

  :where(&.ProseMirror-focused) math-inline.math-select,
  :where(&.ProseMirror-focused) math-display.math-select .math-render {
    background-color: var(--wax-selection-bg, Highlight);
    color: var(--wax-selection-fg, HighlightText);
  }

  :where(&.ProseMirror-focused) .math-node.math-select .math-render.parse-error,
  :where(&.ProseMirror-focused)
    .math-node.math-select.empty-math
    .math-render::before {
    color: var(--wax-selection-fg, HighlightText);
  }

  :where(&.math-window-inactive) math-inline.math-select,
  :where(&.math-window-inactive) math-display.math-select .math-render {
    background-color: var(--wax-selection-inactive-bg, #c8c8c8);
    color: var(--wax-selection-inactive-fg, #323232);
  }

  :where(&) .math-node.math-select .math-render::selection,
  :where(&) .math-node.math-select .math-render *::selection {
    background: transparent;
  }
`

const math: WaxFeature = {
  name: 'math',
  styles,
  nodes: {
    math_display: mathDisplayNode,
    math_inline: mathInlineNode,
  },
  shortcuts: { Backspace: mathBackspace },
  plugins: () => ({
    mathplugin: mathPlugin,
    mathselectplugin: mathSelectPlugin,
  }),
  rules: schema => [
    blockRule(/^\$\$\s+$/, schema.nodes.math_display),
    inlineRule(/(?<!\\)\$(\S(?:[^$]*\S)?)(?<!\\)\$$/, schema.nodes.math_inline),
  ],
}

export default math
