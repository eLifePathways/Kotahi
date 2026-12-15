import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
  afterAll,
} from 'vitest'
import { db, config, migrationManager } from '@coko/server'

import DbTestUtils from '../../../models/DbTestUtils'
import Group from '../../../models/group/group.model'
import Config from '../../../models/config/config.model'
import CmsConnector from '../CmsConnector'
import { HttpError } from '../errors'

const ENDPOINT = 'https://cms.test'

const ok = (): Response =>
  new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })

const connector = (baseUrl = ENDPOINT): CmsConnector =>
  new CmsConnector({ baseUrl, groupId: 'group-id' })

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('CmsConnector', () => {
  describe('sync', () => {
    it('posts the group id to the sync endpoint', async () => {
      fetchMock.mockResolvedValueOnce(ok())

      await connector().sync()

      const [url, init] = fetchMock.mock.calls[0]
      expect(String(url)).toBe(`${ENDPOINT}/api/kotahi/sync`)
      expect(init?.method).toBe('POST')
      expect(JSON.parse(String(init?.body))).toEqual({ groupId: 'group-id' })
    })

    it('handles an endpoint with a trailing slash', async () => {
      fetchMock.mockResolvedValueOnce(ok())

      await connector(`${ENDPOINT}/`).sync()

      expect(String(fetchMock.mock.calls[0][0])).toBe(
        `${ENDPOINT}/api/kotahi/sync`,
      )
    })

    it('throws when the CMS refuses the request', async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }))

      await expect(connector().sync()).rejects.toBeInstanceOf(HttpError)
    })
  })

  describe('forGroup', () => {
    beforeAll(async () => {
      await config.init()
      db.init()
      await migrationManager.migrate()
    })

    beforeEach(async () => {
      await DbTestUtils.clearDb()
    })

    afterAll(async () => {
      await DbTestUtils.clearDb()
    })

    it("uses the endpoint from the group's active config", async () => {
      const group = await Group.insert({})

      await Config.insert({
        groupId: group.id,
        active: true,
        formData: { publishing: { cms: { endpoint: ENDPOINT } } },
      })

      fetchMock.mockResolvedValueOnce(ok())

      const cms = await CmsConnector.forGroup(group.id)
      await cms?.sync()

      expect(String(fetchMock.mock.calls[0][0])).toBe(
        `${ENDPOINT}/api/kotahi/sync`,
      )
    })

    it.each([
      ['no endpoint', { publishing: { cms: { endpoint: null } } }],
      ['empty CMS settings', { publishing: { cms: {} } }],
    ])('returns null when the group has %s', async (_, formData) => {
      const group = await Group.insert({})

      await Config.insert({ groupId: group.id, active: true, formData })

      expect(await CmsConnector.forGroup(group.id)).toBeNull()
    })
  })
})
