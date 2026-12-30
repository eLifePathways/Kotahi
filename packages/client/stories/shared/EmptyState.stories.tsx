import preview from '../../.storybook/preview'
import { Comment } from '../../app/ui/base/Icons'
import EmptyState from '../../app/ui/shared/EmptyState'

const meta = preview.meta({
  component: EmptyState,
})

/**
 * `EmptyState` fills a list or panel that has nothing to show yet: an icon in
 * a tinted circle, a short title and an optional hint about what will appear
 * or how to add something.
 */
export const Base = meta.story({
  args: {
    description: 'Select some text and choose Comment to start a discussion.',
    icon: <Comment />,
    title: 'No comments yet',
  },
})
