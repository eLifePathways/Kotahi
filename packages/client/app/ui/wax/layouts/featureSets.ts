import askAi, { type AskAiConfig } from '../features/askAi'
import blockQuote from '../features/blockQuote'
import citation, { type CitationConfig } from '../features/citation'
import code from '../features/code'
import comments, { type Comment } from '../features/comments'
import emphasis from '../features/emphasis'
import submitOnEnter from '../features/submitOnEnter'
import findAndReplace from '../features/findAndReplace'
import handlebars, { type HandlebarsVariable } from '../features/handlebars'
import headings from '../features/headings'
import images from '../features/images'
import jatsTags from '../features/jatsTags'
import link from '../features/link'
import lists from '../features/lists'
import math from '../features/math'
import mention, { type MentionUser } from '../features/mention'
import notes from '../features/notes'
import smallCaps from '../features/smallCaps'
import strikethrough from '../features/strikethrough'
import strong from '../features/strong'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import tables from '../features/tables'
import title from '../features/title'
import trackChanges, { type TrackChangesConfig } from '../features/trackChanges'
import underline from '../features/underline'
import type { FeatureSet, WaxFeature } from '../editor'
import {
  chatOrder,
  contentOrder,
  fullOrder,
  productionOrder,
  simpleOrder,
} from './schemaOrders'

export type AiConfig = {
  AskAiContentTransformation?: AskAiConfig['transform']
  AiOn?: boolean
  FreeTextPromptsOn?: boolean
  CustomPromptsOn?: boolean
  CustomPrompts?: string[]
}

type AiOptions = { ai?: AiConfig }

const askAiConfig = (ai?: AiConfig): AskAiConfig =>
  ai?.AiOn && ai.AskAiContentTransformation
    ? {
        transform: ai.AskAiContentTransformation,
        freeTextPrompts: !!ai.FreeTextPromptsOn,
        customPrompts: ai.CustomPromptsOn ? ai.CustomPrompts : [],
      }
    : {}

export const addFeatures = (
  featureSet: FeatureSet,
  features: WaxFeature[],
): FeatureSet => ({
  ...featureSet,
  features: [...featureSet.features, ...features],
})

const marks = (): WaxFeature[] => [
  code,
  strong,
  emphasis,
  subscript,
  superscript,
  strikethrough,
  underline,
  smallCaps,
]

const listFeatures = (): WaxFeature[] => [blockQuote, lists]

const blocks = (): WaxFeature[] => [headings, title]

type CommentOptions = {
  initialComments?: Comment[]
  onCommentsChange?: (comments: Comment[]) => void
}

type TrackChangesOptions = { trackChanges?: TrackChangesConfig }

export const simpleFeatureSet = ({
  handlebarsVariables,
}: {
  handlebarsVariables?: () => HandlebarsVariable[]
} = {}): FeatureSet => ({
  features: [
    ...marks(),
    link,
    ...listFeatures(),
    notes,
    ...(handlebarsVariables
      ? [handlebars({ variables: handlebarsVariables })]
      : []),
    ...blocks(),
  ],
  schemaOrder: simpleOrder,
})

export const chatFeatureSet = ({
  onEnterPress,
  mentionUsers,
}: {
  onEnterPress: (html: string) => void
  mentionUsers: () => MentionUser[]
}): FeatureSet => ({
  features: [
    mention({ users: mentionUsers }),
    submitOnEnter({ onSubmit: onEnterPress }),
    ...marks(),
    link,
    ...listFeatures(),
    notes,
    ...blocks(),
  ],
  schemaOrder: chatOrder,
})

type MathOptions = { math?: boolean }

export const fullFeatureSet = ({
  initialComments,
  onCommentsChange,
  trackChanges: trackChangesConfig,
  math: withMath = true,
  ai,
  citationStyleName,
}: CommentOptions &
  TrackChangesOptions &
  MathOptions &
  AiOptions & { citationStyleName?: string } = {}): FeatureSet => ({
  features: [
    askAi(askAiConfig(ai)),
    findAndReplace,
    images,
    ...marks(),
    link,
    ...listFeatures(),
    ...(withMath ? [math] : []),
    notes,
    tables,
    ...blocks(),
    trackChanges(trackChangesConfig),
    comments({ showTitle: true, initialComments, onChange: onCommentsChange }),
    jatsTags,
    citation({ readOnly: true, styleName: citationStyleName }),
  ],
  schemaOrder: fullOrder,
})

export const productionFeatureSet = ({
  initialComments,
  onCommentsChange,
  trackChanges: trackChangesConfig,
  ai,
  ...citationConfig
}: CommentOptions &
  TrackChangesOptions &
  AiOptions &
  CitationConfig = {}): FeatureSet => ({
  features: [
    askAi(askAiConfig(ai)),
    images,
    ...marks(),
    ...listFeatures(),
    ...blocks(),
    notes,
    comments({ showTitle: true, initialComments, onChange: onCommentsChange }),
    link,
    trackChanges(trackChangesConfig),
    math,
    findAndReplace,
    tables,
    jatsTags,
    citation(citationConfig),
  ],
  schemaOrder: productionOrder,
})

export const contentFeatureSet = (): FeatureSet => ({
  features: [
    findAndReplace,
    images,
    ...marks(),
    link,
    ...listFeatures(),
    tables,
    ...blocks(),
  ],
  schemaOrder: contentOrder,
})
