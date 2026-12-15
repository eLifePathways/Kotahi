import {
  describe,
  beforeAll,
  beforeEach,
  afterAll,
  it,
  expect,
  vi,
} from 'vitest'
import { db, config, migrationManager, jobManager } from '@coko/server'

import DbTestUtils from '../../../models/DbTestUtils'
import Group from '../../../models/group/group.model'
import User from '../../../models/user/user.model'
import Manuscript from '../../../models/manuscript/manuscript.model'
import Team from '../../../models/team/team.model'
import Channel from '../../../models/channel/channel.model'
import Config from '../../../models/config/config.model'

vi.mock('../../channel.controllers', () => ({
  addUserToManuscriptChatChannel: vi.fn().mockResolvedValue(undefined),
  removeUserFromManuscriptChatChannel: vi.fn().mockResolvedValue(undefined),
}))

// manuscript.controllers.js loads these with require, which vi.mock does not
// reach, so their exports are swapped before it loads and restored after
const { syncCms, rebuildFlaxSite, restoreRequiredMocks } = vi.hoisted(() => {
  const { createRequire } = process.getBuiltinModule('node:module')
  // vitest runs from packages/server
  const req = createRequire(`${process.cwd()}/`)
  const cms = req('./services/publishing/cms')
  const flax = req('./controllers/flax.controllers')
  const originals = { cms: cms.syncCms, flax: flax.rebuildFlaxSite }

  cms.syncCms = vi.fn()
  flax.rebuildFlaxSite = vi.fn()

  return {
    syncCms: cms.syncCms,
    rebuildFlaxSite: flax.rebuildFlaxSite,
    restoreRequiredMocks: (): void => {
      cms.syncCms = originals.cms
      flax.rebuildFlaxSite = originals.flax
    },
  }
})

// eslint-disable-next-line import/first
import {
  addReviewer,
  createNewVersion,
  makeDecision,
  publishOnCMS,
  removeReviewer,
  reviewerResponse,
  submitManuscript,
  updateManuscript,
} from '../manuscript.controllers'

describe('manuscript.controllers events', () => {
  beforeAll(async () => {
    await config.init()
    db.init()
    await migrationManager.migrate()
  })

  beforeEach(async () => {
    vi.clearAllMocks()
    vi.spyOn(jobManager, 'sendToQueue').mockResolvedValue(undefined)
    await DbTestUtils.clearDb()
  })

  afterAll(async () => {
    restoreRequiredMocks()
    await DbTestUtils.clearDb()
  })

  describe('addReviewer', () => {
    it('emits addedAsReviewer', async () => {
      const group = await Group.insert({})
      const manuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 301,
      })

      await Manuscript.createTeams(manuscript.id)

      const reviewerUser = await User.insert({})

      await addReviewer(manuscript.id, reviewerUser.id, null, false)

      expect(jobManager.sendToQueue).toHaveBeenCalledTimes(1)

      expect(jobManager.sendToQueue).toHaveBeenCalledWith('event-queue', {
        eventType: 'addedAsReviewer',
        userId: reviewerUser.id,
        groupId: group.id,
        manuscriptId: manuscript.id,
        shortId: manuscript.shortId,
      })
    })
  })

  describe('makeDecision', () => {
    it('emits decisionMade when the decision changes', async () => {
      const group = await Group.insert({})

      await Config.insert({
        groupId: group.id,
        active: true,
        formData: {},
      })

      const submitter = await User.insert({})

      const manuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 302,
        submitterId: submitter.id,
        submission: {},
      })

      await Channel.insert({
        manuscriptId: manuscript.id,
        groupId: group.id,
        topic: 'Editorial discussion',
        type: 'editorial',
      })

      await makeDecision(manuscript.id, 'accept', submitter.id)

      expect(jobManager.sendToQueue).toHaveBeenCalledTimes(1)

      expect(jobManager.sendToQueue).toHaveBeenCalledWith('event-queue', {
        eventType: 'decisionMade',
        userId: submitter.id,
        groupId: group.id,
        manuscriptId: manuscript.id,
        shortId: manuscript.shortId,
        decision: 'accept',
      })
    })
  })

  describe('removeReviewer', () => {
    it('emits removedAsReviewer when a reviewer team member is removed', async () => {
      const group = await Group.insert({})
      const manuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 303,
      })

      const reviewerUser = await User.insert({})

      const reviewerTeam = await Team.insert({
        objectId: manuscript.id,
        objectType: 'manuscript',
        role: 'reviewer',
        displayName: 'Reviewers',
      })

      await Team.addMember(reviewerTeam.id, reviewerUser.id, {
        status: 'accepted',
      })

      await removeReviewer(manuscript.id, reviewerUser.id)

      expect(jobManager.sendToQueue).toHaveBeenCalledTimes(1)

      expect(jobManager.sendToQueue).toHaveBeenCalledWith('event-queue', {
        eventType: 'removedAsReviewer',
        userId: reviewerUser.id,
        groupId: group.id,
        manuscriptId: manuscript.id,
        shortId: manuscript.shortId,
      })
    })

    it('does not emit an event when there was no reviewer to remove', async () => {
      const group = await Group.insert({})
      const manuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 304,
      })

      await Team.insert({
        objectId: manuscript.id,
        objectType: 'manuscript',
        role: 'reviewer',
        displayName: 'Reviewers',
      })

      const unrelatedUser = await User.insert({})

      await expect(
        removeReviewer(manuscript.id, unrelatedUser.id),
      ).rejects.toThrow()

      expect(jobManager.sendToQueue).not.toHaveBeenCalled()
    })
  })

  describe('reviewerResponse', () => {
    it('emits reviewerAcceptedInvitation to every editor when a reviewer accepts', async () => {
      const group = await Group.insert({})
      const manuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 305,
      })

      const reviewerUser = await User.insert({})

      const reviewerTeam = await Team.insert({
        objectId: manuscript.id,
        objectType: 'manuscript',
        role: 'reviewer',
        displayName: 'Reviewers',
      })

      await Team.addMember(reviewerTeam.id, reviewerUser.id, {
        status: 'invited',
      })

      const editorUser = await User.insert({})

      const editorTeam = await Team.insert({
        objectId: manuscript.id,
        objectType: 'manuscript',
        role: 'editor',
        displayName: 'Editor',
      })

      await Team.addMember(editorTeam.id, editorUser.id)

      await Channel.insert({
        manuscriptId: manuscript.id,
        groupId: group.id,
        topic: 'Editorial discussion',
        type: 'editorial',
      })

      await reviewerResponse('accepted', reviewerTeam.id, reviewerUser.id)

      expect(jobManager.sendToQueue).toHaveBeenCalledTimes(1)

      expect(jobManager.sendToQueue).toHaveBeenCalledWith('event-queue', {
        eventType: 'reviewerAcceptedInvitation',
        userId: editorUser.id,
        groupId: group.id,
        manuscriptId: manuscript.id,
        shortId: manuscript.shortId,
        reviewerId: reviewerUser.id,
        teamId: reviewerTeam.id,
      })
    })
  })

  describe('submitManuscript', () => {
    it('emits revisionSubmitted to every editor when a revision is submitted', async () => {
      const group = await Group.insert({})

      await Config.insert({
        groupId: group.id,
        active: true,
        formData: {},
      })

      const parentManuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 306,
        submission: {},
        meta: {},
      })

      await Channel.insert({
        manuscriptId: parentManuscript.id,
        groupId: group.id,
        topic: 'Editorial discussion',
        type: 'editorial',
      })

      const revisionManuscript = await Manuscript.insert({
        groupId: group.id,
        shortId: 306,
        parentId: parentManuscript.id,
        submission: {},
        meta: {},
      })

      const editorUser = await User.insert({})

      const editorTeam = await Team.insert({
        objectId: revisionManuscript.id,
        objectType: 'manuscript',
        role: 'editor',
        displayName: 'Editor',
      })

      await Team.addMember(editorTeam.id, editorUser.id)

      await submitManuscript(revisionManuscript.id, '{}', editorUser.id)

      expect(jobManager.sendToQueue).toHaveBeenCalledTimes(1)

      expect(jobManager.sendToQueue).toHaveBeenCalledWith('event-queue', {
        eventType: 'revisionSubmitted',
        userId: editorUser.id,
        groupId: group.id,
        manuscriptId: revisionManuscript.id,
        shortId: revisionManuscript.shortId,
      })
    })
  })

  describe('createNewVersion', () => {
    const setUp = async ({
      allowAuthorsSubmitNewVersion,
      status,
    }: {
      allowAuthorsSubmitNewVersion: boolean
      status: string
    }): Promise<{
      manuscript: Manuscript
      submitter: User
      countVersions: () => Promise<number>
    }> => {
      const group = await Group.insert({})

      await Config.insert({
        groupId: group.id,
        active: true,
        formData: { submission: { allowAuthorsSubmitNewVersion } },
      })

      const submitter = await User.insert({})

      const manuscript = await Manuscript.createNewManuscript({
        groupId: group.id,
        submitterId: submitter.id,
        status,
        submission: {},
        meta: {},
      })

      const countVersions = async (): Promise<number> =>
        (await Manuscript.find({ parentId: manuscript.id })).totalCount

      return { manuscript, submitter, countVersions }
    }

    it('stops the submitter when the config disallows it and no revision was asked for', async () => {
      const { manuscript, submitter, countVersions } = await setUp({
        allowAuthorsSubmitNewVersion: false,
        status: 'accepted',
      })

      await expect(
        createNewVersion(manuscript.id, submitter.id),
      ).rejects.toMatchObject({
        extensions: { code: 'NEW_VERSION_NOT_ALLOWED' },
      })

      expect(await countVersions()).toBe(0)
    })

    it('lets the submitter through after a revise decision', async () => {
      const { manuscript, submitter, countVersions } = await setUp({
        allowAuthorsSubmitNewVersion: false,
        status: 'revise',
      })

      const version = await createNewVersion(manuscript.id, submitter.id)

      expect(version.status).toBe('revising')
      expect(await countVersions()).toBe(1)
    })

    it('lets the submitter through when the config always allows it', async () => {
      const { manuscript, submitter, countVersions } = await setUp({
        allowAuthorsSubmitNewVersion: true,
        status: 'accepted',
      })

      await createNewVersion(manuscript.id, submitter.id)

      expect(await countVersions()).toBe(1)
    })

    it('does not limit users other than the submitter', async () => {
      const { manuscript, countVersions } = await setUp({
        allowAuthorsSubmitNewVersion: false,
        status: 'accepted',
      })

      const editor = await User.insert({})

      const version = await createNewVersion(manuscript.id, editor.id)

      expect(version.status).toBe('accepted')
      expect(await countVersions()).toBe(1)
    })
  })

  describe('publishOnCMS', () => {
    it('syncs the CMS and rebuilds the Flax site', async () => {
      syncCms.mockResolvedValueOnce(true)
      rebuildFlaxSite.mockResolvedValueOnce(undefined)

      expect(await publishOnCMS('group-id', 'manuscript-id')).toBe(true)
      expect(syncCms).toHaveBeenCalledWith('group-id')
      expect(rebuildFlaxSite).toHaveBeenCalledWith('group-id', {
        manuscriptId: 'manuscript-id',
      })
    })

    it('still rebuilds the Flax site when the CMS fails, then throws', async () => {
      syncCms.mockRejectedValueOnce(new Error('CMS is down'))
      rebuildFlaxSite.mockResolvedValueOnce(undefined)

      await expect(publishOnCMS('group-id', 'manuscript-id')).rejects.toThrow(
        'CMS is down',
      )
      expect(rebuildFlaxSite).toHaveBeenCalledTimes(1)
    })

    it('throws when the Flax rebuild fails', async () => {
      syncCms.mockResolvedValueOnce(true)
      rebuildFlaxSite.mockRejectedValueOnce(new Error('Flax is down'))

      await expect(publishOnCMS('group-id', 'manuscript-id')).rejects.toThrow(
        'Flax is down',
      )
    })
  })

  describe('updateManuscript', () => {
    const insertManuscript = async (status: string): Promise<Manuscript> => {
      const group = await Group.insert({})

      await Config.insert({
        groupId: group.id,
        active: true,
        formData: { instanceName: 'journal' },
      })

      return Manuscript.insert({
        groupId: group.id,
        status,
        meta: {},
        submission: {},
      })
    }

    const unpublish = (id: string): Promise<Manuscript> =>
      updateManuscript(id, JSON.stringify({ status: 'unpublished' }))

    it('syncs the CMS after saving an unpublished manuscript', async () => {
      const manuscript = await insertManuscript('published')
      let statusSeenByCms: string | undefined

      syncCms.mockImplementationOnce(async () => {
        statusSeenByCms = (await Manuscript.findById(manuscript.id)).status
        return true
      })

      await unpublish(manuscript.id)

      expect(syncCms).toHaveBeenCalledWith(manuscript.groupId)
      expect(statusSeenByCms).toBe('unpublished')
    })

    it('unpublishes the manuscript even when the CMS fails', async () => {
      const manuscript = await insertManuscript('published')

      syncCms.mockRejectedValueOnce(new Error('CMS is down'))

      const updated = await unpublish(manuscript.id)

      expect(updated.status).toBe('unpublished')
      expect((await Manuscript.findById(manuscript.id)).status).toBe(
        'unpublished',
      )
    })

    it('does not sync the CMS for a manuscript that was not published', async () => {
      const manuscript = await insertManuscript('accepted')

      await unpublish(manuscript.id)

      expect(syncCms).not.toHaveBeenCalled()
    })
  })
})
