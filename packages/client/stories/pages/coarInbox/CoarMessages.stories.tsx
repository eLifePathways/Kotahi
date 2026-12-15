import preview from '../../../.storybook/preview'
import CoarMessages from '../../../app/components/component-review/src/components/coar/CoarMessages'

const offer = {
  '@context': [
    'https://www.w3.org/ns/activitystreams',
    'https://coar-notify.net',
  ],
  id: 'urn:uuid:0370c0fb-bb78-4a9b-87f5-bed307a509dd',
  type: ['Offer', 'coar-notify:ReviewAction'],
  actor: {
    id: 'https://orcid.org/0000-0002-1825-0097',
    name: 'Josiah Carberry',
    type: 'Person',
  },
  object: {
    id: 'https://research-organisation.org/repository/preprint/201203/421/',
    'ietf:cite-as': 'https://doi.org/10.5555/12345680',
  },
  origin: {
    id: 'https://research-organisation.org/repository',
    inbox: 'https://research-organisation.org/inbox/',
    type: 'Service',
  },
}

const message = (id: string, payload: unknown): Record<string, unknown> => ({
  id,
  created: '2026-12-15T10:00:00.000Z',
  manuscript: null,
  payload: JSON.stringify(payload),
})

const meta = preview.meta({
  component: CoarMessages,
  args: {
    collapsible: true,
    config: { instanceName: 'prc', urlFrag: '' },
    loading: false,
  },
})

export const Base = meta.story({
  args: {
    messages: [message('offer', offer)],
  },
})

// Rows the inbox used to store for a POST without a JSON body: they crashed
// the whole page
export const WithoutPayload = meta.story({
  args: {
    messages: [
      message('offer', offer),
      message('null-payload', null),
      message('empty-payload', {}),
      message('non-string-type', { ...offer, type: ['Offer', null] }),
    ],
  },
})
