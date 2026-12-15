import { describe, beforeAll, beforeEach, afterAll, it, expect } from 'vitest'
import { db, config, migrationManager } from '@coko/server'

import DbTestUtils from '../../DbTestUtils'

const MIGRATION_BEFORE_REMOVAL = '1797322444-ensure-publishing-cms.ts'

const offerPayload = {
  id: 'urn:uuid:offer',
  type: ['Offer', 'coar-notify:ReviewAction'],
}

const remainingIds = async (): Promise<string[]> =>
  (await db('coar_notifications').select('id').orderBy('id')).map(
    ({ id }: { id: string }) => id,
  )

describe('Remove empty COAR notifications migration', () => {
  beforeAll(async () => {
    await config.init()
    db.init()
  })

  beforeEach(async () => {
    await DbTestUtils.dropAllTables()
    await migrationManager.migrate({ to: MIGRATION_BEFORE_REMOVAL })
  })

  afterAll(async () => {
    await DbTestUtils.clearDb()
  })

  it('removes rows without a payload, keeping the rest', async () => {
    await db.raw(`
      INSERT INTO coar_notifications (id, payload) VALUES
        ('00000000-0000-4000-8000-000000000001', NULL),
        ('00000000-0000-4000-8000-000000000002', 'null'::jsonb),
        ('00000000-0000-4000-8000-000000000003', '{}'::jsonb),
        ('00000000-0000-4000-8000-000000000004', '${JSON.stringify(offerPayload)}'::jsonb)
    `)

    await migrationManager.migrate({ step: 1 })

    expect(await remainingIds()).toEqual([
      '00000000-0000-4000-8000-000000000004',
    ])
  })
})
