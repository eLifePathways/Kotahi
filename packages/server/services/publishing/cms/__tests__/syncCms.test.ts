import { describe, it, expect, vi, beforeEach } from 'vitest'

const { forGroup, sync } = vi.hoisted(() => ({
  forGroup: vi.fn(),
  sync: vi.fn(),
}))

vi.mock('../../../connectors/CmsConnector', () => ({
  default: { forGroup },
}))

// eslint-disable-next-line import/first
import { syncCms } from '..'

beforeEach(() => {
  vi.resetAllMocks()
})

describe('syncCms', () => {
  it('returns false without calling a CMS when the group has none', async () => {
    forGroup.mockResolvedValueOnce(null)

    expect(await syncCms('group-id')).toBe(false)
    expect(forGroup).toHaveBeenCalledWith('group-id')
    expect(sync).not.toHaveBeenCalled()
  })

  it("asks the group's CMS to sync and returns true", async () => {
    forGroup.mockResolvedValueOnce({ sync })
    sync.mockResolvedValueOnce(undefined)

    expect(await syncCms('group-id')).toBe(true)
    expect(sync).toHaveBeenCalledTimes(1)
  })

  it('throws when the CMS call fails', async () => {
    forGroup.mockResolvedValueOnce({ sync })
    sync.mockRejectedValueOnce(new Error('CMS is down'))

    await expect(syncCms('group-id')).rejects.toThrow('CMS is down')
  })
})
