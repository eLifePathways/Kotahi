import { describe, beforeAll, beforeEach, afterAll, it, expect } from 'vitest'
import { db, config, migrationManager } from '@coko/server'

import DbTestUtils from '../../DbTestUtils'
import Manuscript from '../manuscript.model'

const MIGRATION_BEFORE_CLEAR = '1793713260-allow-null-sender.ts'

const at = (minutes: number): Date => new Date(Date.UTC(2026, 0, 1, 0, minutes))

const createVersion = async ({
  parentId = null,
  created,
  published = null,
  status,
}: {
  parentId?: string | null
  created: Date
  published?: Date | null
  status: string
}): Promise<string> => {
  const { id } = await Manuscript.insert({
    parentId,
    status,
    published: published?.toISOString() ?? null,
  })

  await Manuscript.backdateCreated(id, created)
  return id
}

const publishedOf = async (id: string): Promise<Date | null> => {
  const { published } = await Manuscript.findById(id)
  return published ? new Date(published) : null
}

describe('Clear copied version published dates migration', () => {
  beforeAll(async () => {
    await config.init()
    db.init()
  })

  beforeEach(async () => {
    await DbTestUtils.dropAllTables()
    await migrationManager.migrate({ to: MIGRATION_BEFORE_CLEAR })
  })

  afterAll(async () => {
    await DbTestUtils.clearDb()
  })

  it('clears dates copied from an earlier version, keeping real ones', async () => {
    // Published, then asked to revise: a real date, whatever the status
    const v1 = await createVersion({
      created: at(0),
      published: at(1),
      status: 'revise',
    })

    // Copied from version 1 while in revision
    const v2 = await createVersion({
      parentId: v1,
      created: at(2),
      published: at(1),
      status: 'revising',
    })

    // Copied from version 2, which already had version 1's date
    const v3 = await createVersion({
      parentId: v1,
      created: at(3),
      published: at(1),
      status: 'revising',
    })

    await migrationManager.migrate({ step: 1 })

    expect(await publishedOf(v1)).toEqual(at(1))
    expect(await publishedOf(v2)).toBeNull()
    expect(await publishedOf(v3)).toBeNull()
  })

  it('keeps the date of a version that was published itself', async () => {
    const v1 = await createVersion({
      created: at(0),
      published: at(1),
      status: 'published',
    })

    // Copied version 1's date, then was published with a new one
    const v2 = await createVersion({
      parentId: v1,
      created: at(2),
      published: at(5),
      status: 'published',
    })

    // Copied from version 2
    const v3 = await createVersion({
      parentId: v1,
      created: at(6),
      published: at(5),
      status: 'revising',
    })

    // Never published
    const v4 = await createVersion({
      parentId: v1,
      created: at(7),
      status: 'revising',
    })

    await migrationManager.migrate({ step: 1 })

    expect(await publishedOf(v1)).toEqual(at(1))
    expect(await publishedOf(v2)).toEqual(at(5))
    expect(await publishedOf(v3)).toBeNull()
    expect(await publishedOf(v4)).toBeNull()
  })

  it('only compares versions of the same manuscript', async () => {
    const a = await createVersion({
      created: at(0),
      published: at(1),
      status: 'published',
    })

    const b = await createVersion({
      created: at(2),
      status: 'published',
    })

    // Same date as manuscript a, but no relation to it
    const bVersion = await createVersion({
      parentId: b,
      created: at(3),
      published: at(1),
      status: 'published',
    })

    await migrationManager.migrate({ step: 1 })

    expect(await publishedOf(a)).toEqual(at(1))
    expect(await publishedOf(bVersion)).toEqual(at(1))
  })
})
