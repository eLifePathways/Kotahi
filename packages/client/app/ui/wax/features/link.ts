import { th } from '@coko/client'
import { InputRule } from 'prosemirror-inputrules'
import type { MarkSpec, MarkType } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'
import { css } from 'styled-components'

import type { WaxFeature } from '../editor'

const linkMark: MarkSpec = {
  attrs: {
    href: { default: null },
    rel: { default: '' },
    target: { default: 'blank' },
    title: { default: null },
  },
  excludes: 'link',
  inclusive: false,
  parseDOM: [
    {
      tag: 'a[href]',
      getAttrs: (dom: HTMLElement): Record<string, unknown> => {
        const href = dom.getAttribute('href')
        const target = href && href.indexOf('#') === 0 ? '' : 'blank'

        return {
          href: dom.getAttribute('href'),
          title: dom.getAttribute('title'),
          target,
        }
      },
    },
  ],
  toDOM: mark => ['a', mark.attrs, 0],
}

const linkPattern =
  /(?:(?:(https|http|ftp)+):\/\/)?(?:\S+(?::\S*)?(@))?(?:(?:([a-z0-9][a-z0-9-]*)?[a-z0-9]+)(?:\.(?:[a-z0-9-])*[a-z0-9]+)*(?:\.(?:[a-z]{2,})(:\d{1,5})?))(?:\/[^\s]*)?\s$/i

const linkRule = (markType: MarkType): InputRule =>
  new InputRule(linkPattern, (state, match, start, end) => {
    const $start = state.doc.resolve(start)
    if (!$start.parent.type.allowsMarkType(markType)) return null

    const linkString = match[0].substring(0, match[0].length - 1)

    const attrs =
      match[2] === '@'
        ? { href: `mailto:${linkString}` }
        : { href: linkString, target: '_blank' }

    return state.tr
      .addMark(start, end, markType.create(attrs))
      .insertText(' ', start + linkString.length)
  })

export const canToggleLink = (state: EditorState): boolean => {
  const { $from, $to, from, to } = state.selection
  return from !== to && $from.parent === $to.parent && $from.parent.isTextblock
}

export type ActiveLink = { href: string; from: number; to: number }

export const getActiveLink = (state: EditorState): ActiveLink | null => {
  const type = state.schema.marks.link
  const { $from, $to } = state.selection
  if (!$from.sameParent($to)) return null

  let pos = $from.start()
  let current: ActiveLink | null = null
  let found: ActiveLink | null = null

  $from.parent.forEach(child => {
    const end = pos + child.nodeSize
    const mark = type.isInSet(child.marks)

    if (mark && current && current.href === mark.attrs.href) current.to = end
    else
      current = mark
        ? { href: mark.attrs.href ?? '', from: pos, to: end }
        : null

    if (current && current.from <= $from.pos && current.to >= $to.pos)
      found = current

    pos = end
  })

  return found
}

export const setLink =
  (href: string): Command =>
  (state, dispatch) => {
    const type = state.schema.marks.link
    const active = getActiveLink(state)
    const { from, to } = active ?? state.selection
    if (from === to) return false

    dispatch?.(
      state.tr.addMark(from, to, type.create({ href, target: 'blank' })),
    )
    return true
  }

/**
 * Removing a link  behaves a bit differently than simply removing a mark.
 * removing a mark would simply remove the mark for that selection, while what
 * we want here is if the cursor is within a link (or the selection is a
 * subselection of the link) to expand the selection to the rest of the link
 * annotation and remove it as a whole.
 */
export const removeLink: Command = (state, dispatch) => {
  const active = getActiveLink(state)
  if (!active) return false

  dispatch?.(
    state.tr.removeMark(active.from, active.to, state.schema.marks.link),
  )
  return true
}

const styles = css`
  :where(&) a,
  :where(&) a:hover,
  :where(&) a:active {
    border-bottom: 2px solid currentcolor;
    color: ${th('colorPrimary')};
  }
`

const link: WaxFeature = {
  name: 'link',
  styles,
  marks: { link: linkMark },
  rules: schema => [linkRule(schema.marks.link)],
}

export default link
