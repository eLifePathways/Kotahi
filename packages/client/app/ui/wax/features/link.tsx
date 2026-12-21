import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Input, type InputRef } from 'antd'
import { grid, th } from '@coko/client'
import { InputRule } from 'prosemirror-inputrules'
import type { MarkSpec, MarkType } from 'prosemirror-model'
import {
  Plugin,
  PluginKey,
  type Command,
  type EditorState,
} from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import styled, { css } from 'styled-components'

import { Delete, Edit } from '../../base/Icons'
import Button from '../../shared/Button'
import ButtonGroup from '../../shared/ButtonGroup'
import { Overlay, useWax, type WaxFeature } from '../editor'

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
  const { parent } = $from

  return (
    from !== to &&
    parent === $to.parent &&
    parent.inlineContent &&
    parent.type.allowsMarkType(state.schema.marks.link)
  )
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

type LinkEditorState = { editing: boolean; opened: number }

const linkKey = new PluginKey<LinkEditorState>('link')

const linkPlugin = (): Plugin<LinkEditorState> =>
  new Plugin<LinkEditorState>({
    key: linkKey,
    state: {
      init: (): LinkEditorState => ({ editing: false, opened: 0 }),
      apply(tr, value): LinkEditorState {
        const editing = tr.getMeta(linkKey) as boolean | undefined
        if (editing !== undefined)
          return {
            editing,
            opened: value.opened + Number(editing && !value.editing),
          }
        if (value.editing && tr.selectionSet)
          return { ...value, editing: false }
        return value
      },
    },
  })

const isEditingLink = (state: EditorState): boolean =>
  linkKey.getState(state)?.editing ?? false

export const canEditLink = (state: EditorState): boolean =>
  !!getActiveLink(state) || canToggleLink(state)

export const openLinkEditor: Command = (state, dispatch) => {
  if (!canEditLink(state)) return false
  dispatch?.(state.tr.setMeta(linkKey, true).setMeta('addToHistory', false))
  return true
}

export const closeLinkEditor: Command = (state, dispatch) => {
  if (!isEditingLink(state)) return false
  dispatch?.(state.tr.setMeta(linkKey, false).setMeta('addToHistory', false))
  return true
}

export const setLink =
  (href: string): Command =>
  (state, dispatch) => {
    const type = state.schema.marks.link
    const active = getActiveLink(state)
    const { from, to } = active ?? state.selection
    if (from === to) return false

    dispatch?.(
      state.tr
        .addMark(from, to, type.create({ href, target: 'blank' }))
        .setMeta(linkKey, false),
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
    state.tr
      .removeMark(active.from, active.to, state.schema.marks.link)
      .setMeta(linkKey, false),
  )
  return true
}

// #region overlay
const LinkForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
  width: ${grid(40)};
`

const LinkDetails = styled.div`
  align-items: center;
  display: flex;
  gap: ${grid(1)};
  max-width: ${grid(50)};
`

const Address = styled.a`
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`

type LinkPanelProps = { view: EditorView; link: ActiveLink | null }

const LinkEditor = ({ view, link }: LinkPanelProps): ReactNode => {
  const [href, setHref] = useState(link?.href ?? '')
  const inputRef = useRef<InputRef>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const cancel = (): void => {
    closeLinkEditor(view.state, view.dispatch)
    view.focus()
  }

  return (
    <LinkForm
      onSubmit={(event): void => {
        event.preventDefault()
        setLink(href)(view.state, view.dispatch)
        view.focus()
      }}
    >
      <Input
        aria-label="Link address"
        onChange={(event): void => setHref(event.target.value)}
        placeholder="https://"
        ref={inputRef}
        value={href}
      />
      <ButtonGroup justify="right">
        <Button onClick={cancel} size="small">
          Cancel
        </Button>
        <Button disabled={!href} htmlType="submit" size="small" type="primary">
          Apply
        </Button>
      </ButtonGroup>
    </LinkForm>
  )
}

const LinkSummary = ({
  view,
  link,
}: LinkPanelProps & { link: ActiveLink }): ReactNode => (
  <LinkDetails>
    <Address href={link.href} rel="noreferrer" target="_blank">
      {link.href}
    </Address>
    <Button
      aria-label="Edit link"
      icon={<Edit />}
      onClick={(): void => {
        openLinkEditor(view.state, view.dispatch)
      }}
      size="small"
      title="Edit link"
      type="text"
    />
    <Button
      aria-label="Remove link"
      icon={<Delete />}
      onClick={(): void => {
        removeLink(view.state, view.dispatch)
        view.focus()
      }}
      size="small"
      title="Remove link"
      type="text"
    />
  </LinkDetails>
)

const LinkOverlay = (): ReactNode => {
  const { active } = useWax()
  const { view, state } = active
  if (!view) return null

  const editing = isEditingLink(state)
  const link = getActiveLink(state)
  if (!editing && !link) return null

  const { from, to } = link ?? state.selection
  const opened = linkKey.getState(state)?.opened

  return (
    <Overlay
      from={from}
      key={opened}
      label="Link"
      onDismiss={(): void => {
        closeLinkEditor(view.state, view.dispatch)
      }}
      placement={['bottomLeft', 'topLeft']}
      to={to}
      view={view}
    >
      {editing || !link ? (
        <LinkEditor link={link} view={view} />
      ) : (
        <LinkSummary link={link} view={view} />
      )}
    </Overlay>
  )
}
// #endregion overlay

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
  overlay: LinkOverlay,
  marks: { link: linkMark },
  shortcuts: { 'Mod-k': openLinkEditor },
  plugins: () => ({ link: linkPlugin() }),
  rules: schema => [linkRule(schema.marks.link)],
}

export default link
