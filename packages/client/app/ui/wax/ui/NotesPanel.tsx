import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Plugin, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import styled, { type RuleSet } from 'styled-components'
import { grid, th } from '@coko/client'

import { useWax, type NestedView } from '../editor'
import {
  getMatches,
  isCurrentMatch,
  searchResultClass,
  type Match,
} from '../features/findAndReplace'
import { findNotes, type Note } from '../features/notes'

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(1)};
`

const Empty = styled.p`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
  margin: 0;
`

const Mount = styled.div<{ $styles: RuleSet[] }>`
  border-radius: ${th('borderRadius')};
  outline: 2px solid transparent;
  transition: outline-color 0.2s ease;

  &:focus-visible {
    outline-color: ${th('colorPrimary')};
    outline-offset: 0;
  }

  ${({ $styles }): RuleSet[] => $styles}
`

const NoteRow = styled.div`
  align-items: baseline;
  display: flex;
  gap: ${grid(2)};
`

const NoteBody = styled.div`
  flex: 1;
  min-width: 0;
`

const NoteNumber = styled.div`
  color: ${th('colorTextMuted')};
  font-size: ${th('fontSizeBaseSmall')};
  min-width: ${grid(4)};
  text-align: right;
`

type Range = { from: number; to: number }

/** The note's content range in the main document. */
const contentRange = (note: Note): Range => ({
  from: note.pos + 1,
  to: note.pos + note.node.nodeSize - 1,
})

type NoteMatch = Match & { current: boolean }

/** Find-and-replace matches inside the note, in the note editor's positions. */
const noteMatches = (main: EditorState, note: Note): NoteMatch[] => {
  const { from, to } = contentRange(note)

  return getMatches(main)
    .filter(match => match.from >= from && match.to <= to)
    .map(match => ({
      from: match.from - from,
      to: match.to - from,
      current: isCurrentMatch(main, match),
    }))
}

/**
 * Find and replace searches the main document, which includes the notes'
 * content. The main editor cannot show highlights inside a note (it only
 * renders the note marker), so each note editor draws its own.
 */
const searchHighlights = (getMatchesInNote: () => NoteMatch[]): Plugin =>
  new Plugin({
    props: {
      decorations: (state): DecorationSet =>
        DecorationSet.create(
          state.doc,
          getMatchesInNote().map(({ from, to, current }) =>
            Decoration.inline(from, to, { class: searchResultClass(current) }),
          ),
        ),
    },
  })

type NoteEditorProps = {
  note: Note
  view: EditorView
  main: EditorState
}

const NoteEditor = ({ note, view, main }: NoteEditorProps): ReactNode => {
  const { createNestedView, styles } = useWax()
  const mount = useRef<HTMLDivElement>(null)
  const inner = useRef<NestedView | null>(null)
  const scrolledTo = useRef('')

  useEffect(() => {
    if (!mount.current) return undefined

    const findSelf = (): Note | undefined =>
      findNotes(view.state.doc).find(n => n.id === note.id)

    const initial = findSelf()
    if (!initial) return undefined

    const nested = createNestedView({
      outer: view,
      place: { mount: mount.current },
      node: initial.node,
      contentStart: () => {
        const self = findSelf()
        return self ? contentRange(self).from : null
      },
      plugins: [
        searchHighlights(() => {
          const self = findSelf()
          return self ? noteMatches(view.state, self) : []
        }),
      ],
    })

    inner.current = nested
    return nested.destroy
  }, [createNestedView, view, note.id])

  useEffect(() => {
    const nested = inner.current
    if (!nested || note.node.eq(nested.view.state.doc)) return
    nested.sync(note.node)
  }, [note.node])

  /**
   * Some of what a note editor shows depends on the main editor's state, eg.
   * search highlights or whether tracked changes are shown. Redraw when it
   * changes.
   */
  useEffect(() => {
    const nested = inner.current
    if (!nested) return
    nested.refresh()

    const current = noteMatches(main, note).find(match => match.current)
    const key = current ? `${current.from}:${current.to}` : ''

    if (key && key !== scrolledTo.current)
      nested.view.dom
        .querySelector('.search-result-current')
        ?.scrollIntoView({ block: 'nearest' })

    scrolledTo.current = key
  }, [main, note])

  return (
    <Mount $styles={styles} aria-label={`Note ${note.number}`} ref={mount} />
  )
}

type NotesPanelProps = {
  className?: string
}

const NotesPanel = ({ className }: NotesPanelProps): ReactNode => {
  const { view, state } = useWax()
  const { doc } = state
  const notes = useMemo(() => findNotes(doc), [doc])

  return (
    <List aria-label="Notes" className={className} role="region">
      {notes.length === 0 ? <Empty>No notes</Empty> : null}
      {view
        ? notes.map(note => (
            <NoteRow key={note.id}>
              <NoteNumber>{note.number}</NoteNumber>
              <NoteBody>
                <NoteEditor main={state} note={note} view={view} />
              </NoteBody>
            </NoteRow>
          ))
        : null}
    </List>
  )
}

export default NotesPanel
