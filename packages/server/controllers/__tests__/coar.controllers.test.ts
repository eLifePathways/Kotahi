import { describe, beforeAll, beforeEach, afterAll, it, expect } from 'vitest'
import { db, config, migrationManager } from '@coko/server'

import DbTestUtils from '../../models/DbTestUtils'
import CoarNotification from '../../models/coarNotification/coarNotification.model'
import Group from '../../models/group/group.model'
import Token from '../../models/token/token.model'
import { handleIncomingInboxMessage } from '../coar/coar.controllers'

const GROUP_NAME = 'coar-group'
const TOKEN = 'coar-secret'
const AUTH_HEADER = `Bearer ${TOKEN}`

const storedPayloads = async (): Promise<unknown[]> =>
  (await CoarNotification.find({})).result.map(({ payload }) => payload)

describe('handleIncomingInboxMessage', () => {
  beforeAll(async () => {
    await config.init()
    db.init()
    await migrationManager.migrate()
  })

  beforeEach(async () => {
    await DbTestUtils.clearDb()
    const group = await Group.insert({ name: GROUP_NAME })
    await Token.generateToken('coar', TOKEN, group.id)
  })

  afterAll(async () => {
    await DbTestUtils.clearDb()
  })

  // A NULL payload made the COAR inbox page crash for every group
  it.each([
    ['no body', undefined],
    ['an empty object', {}],
  ])('rejects %s without recording it', async (_, payload) => {
    const result = await handleIncomingInboxMessage(
      payload,
      GROUP_NAME,
      AUTH_HEADER,
    )

    expect(result).toEqual({ status: 400, message: 'No payload provided' })
    expect(await storedPayloads()).toEqual([])
  })

  it('does not record a payload-less message for an unknown group', async () => {
    const result = await handleIncomingInboxMessage(
      undefined,
      'no-such-group',
      AUTH_HEADER,
    )

    expect(result).toEqual({ status: 404, message: 'Group not found' })
    expect(await storedPayloads()).toEqual([])
  })

  it('still records a rejected message that has a payload', async () => {
    const payload = { id: 'urn:uuid:offer', type: 'Offer' }

    const result = await handleIncomingInboxMessage(
      payload,
      GROUP_NAME,
      AUTH_HEADER,
    )

    expect(result).toEqual({
      status: 400,
      message: 'Property `@context` is invalid',
    })

    expect(await storedPayloads()).toEqual([payload])
  })
})

describe('CoarNotification', () => {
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

  it('requires a payload', async () => {
    await expect(CoarNotification.insert({})).rejects.toThrow(/payload/)
    expect(await storedPayloads()).toEqual([])
  })
})
