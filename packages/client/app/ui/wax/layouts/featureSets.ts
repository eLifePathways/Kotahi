import type { AutocompleteAction, Options } from 'prosemirror-autocomplete'

import askAi from '../features/askAi'
import blockQuote from '../features/blockQuote'
import callout from '../features/callout'
import citation from '../features/citation'
import code from '../features/code'
import comments, { type Comment } from '../features/comments'
import emphasis from '../features/emphasis'
import enter from '../features/enter'
import findAndReplace from '../features/findAndReplace'
import handlebars from '../features/handlebars'
import headings from '../features/headings'
import images from '../features/images'
import jatsTags from '../features/jatsTags'
import trackedParagraph from '../features/trackedParagraph'
import link from '../features/link'
import lists from '../features/lists'
import math from '../features/math'
import mention from '../features/mention'
import notes from '../features/notes'
import smallCaps from '../features/smallCaps'
import strikethrough from '../features/strikethrough'
import strong from '../features/strong'
import subscript from '../features/subscript'
import superscript from '../features/superscript'
import tables from '../features/tables'
import title from '../features/title'
import trackChanges, { type TrackChangesConfig } from '../features/trackChanges'
import typography from '../features/typography'
import underline from '../features/underline'
import type { FeatureSet, WaxFeature } from '../editor'
import {
  chatOrder,
  contentOrder,
  fullOrder,
  productionOrder,
  simpleOrder,
} from './schemaOrders'

export type HandlebarsActions = (action: AutocompleteAction) => void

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

const blocks = ({ tracked = false } = {}): WaxFeature[] => [
  headings({ tracked }),
  title({ tracked }),
]

type CommentOptions = {
  initialComments?: Comment[]
  onCommentsChange?: (comments: Comment[]) => void
}

type ImageOptions = { imageConfig?: unknown }

type TrackChangesOptions = { trackChanges?: TrackChangesConfig }

export const simpleFeatureSet = ({
  handlebarsActions,
}: { handlebarsActions?: HandlebarsActions } = {}): FeatureSet => ({
  features: [
    typography,
    ...marks(),
    link,
    ...listFeatures(),
    math,
    notes,
    ...(handlebarsActions ? [handlebars(handlebarsActions)] : []),
    ...blocks(),
  ],
  schemaOrder: simpleOrder,
})

export const chatFeatureSet = ({
  onEnterPress,
  autoCompleteReducer,
}: {
  onEnterPress: (html: string) => void
  autoCompleteReducer: Options['reducer']
}): FeatureSet => ({
  features: [
    typography,
    mention({ reducer: autoCompleteReducer }),
    enter({ getContentOnEnter: onEnterPress }),
    ...marks(),
    link,
    ...listFeatures(),
    math,
    notes,
    ...blocks(),
  ],
  schemaOrder: chatOrder,
})

export const fullFeatureSet = ({
  initialComments,
  onCommentsChange,
  imageConfig,
  trackChanges: trackChangesConfig,
}: CommentOptions & ImageOptions & TrackChangesOptions = {}): FeatureSet => ({
  features: [
    trackedParagraph,
    typography,
    askAi,
    findAndReplace,
    images(imageConfig),
    ...marks(),
    link,
    ...listFeatures(),
    math,
    notes,
    tables,
    ...blocks({ tracked: true }),
    trackChanges(trackChangesConfig),
    comments({ showTitle: true, initialComments, onChange: onCommentsChange }),
    jatsTags,
    citation(),
    callout(),
  ],
  schemaOrder: fullOrder,
})

export const productionFeatureSet = ({
  initialComments,
  onCommentsChange,
  imageConfig,
  trackChanges: trackChangesConfig,
}: CommentOptions & ImageOptions & TrackChangesOptions = {}): FeatureSet => ({
  features: [
    trackedParagraph,
    typography,
    askAi,
    images(imageConfig),
    ...marks(),
    ...listFeatures(),
    ...blocks({ tracked: true }),
    notes,
    comments({ showTitle: true, initialComments, onChange: onCommentsChange }),
    link,
    trackChanges(trackChangesConfig),
    math,
    findAndReplace,
    tables,
    jatsTags,
    citation(),
    callout(),
  ],
  schemaOrder: productionOrder,
})

export const contentFeatureSet = ({
  imageConfig,
}: ImageOptions = {}): FeatureSet => ({
  features: [
    trackedParagraph,
    typography,
    findAndReplace,
    images(imageConfig),
    ...marks(),
    link,
    ...listFeatures(),
    math,
    tables,
    ...blocks(),
  ],
  schemaOrder: contentOrder,
})
