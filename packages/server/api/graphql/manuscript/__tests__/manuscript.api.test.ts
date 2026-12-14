import { describe, afterEach, beforeAll, afterAll, it, expect } from 'vitest'
import gql from 'graphql-tag'
import {
  createGraphqlTestServer,
  migrationManager,
  db,
  config,
} from '@coko/server'

import DbTestUtils from '../../../../models/DbTestUtils'
import { Group, User, Manuscript, Team, Config } from '../../../../models'

const comments = [
  {
    id: '6b46da14-ebc3-4398-a243-018d8c0f9c79',
    from: 656,
    to: 660,
    data: {
      pmTo: 660,
      type: 'comment',
      group: 'main',
      pmFrom: 656,
      viewId: 'main',
      conversation: [
        {
          content: 'demo comment',
          timestamp: 1601559766164,
          displayName: 'demo',
        },
      ],
    },
  },
  {
    id: 'dbc46918-f926-4126-85c7-2a6876d24528',
    from: 1821,
    to: 1827,
    data: {
      pmTo: 1827,
      type: 'comment',
      group: 'main',
      pmFrom: 1821,
      viewId: 'main',
      conversation: [
        {
          content: 'comment',
          timestamp: 1601559775708,
          displayName: 'demo',
        },
      ],
    },
  },
]

describe('Manuscript API', () => {
  beforeAll(async () => {
    await config.init()
    db.init()
    await migrationManager.migrate()
  })

  afterEach(async () => {
    await DbTestUtils.clearDb()
  })

  afterAll(async () => {
    await DbTestUtils.clearDb()
  })

  it('reads wax comments', async () => {
    const group = await Group.insert({})
    const user = await User.insert({})

    const manuscript = await Manuscript.insert({
      meta: {
        comments,
      },
    })

    const team = await Team.insert({
      role: 'groupManager',
      displayName: 'Group Manager',
      objectId: group.id,
      objectType: 'group',
    })

    await Team.addMember(team.id, user.id)

    const QUERY = gql`
      query Manuscript($id: ID!) {
        manuscript(id: $id) {
          id
          meta {
            comments
          }
        }
      }
    `

    const gqlServer = await createGraphqlTestServer()

    const result = await gqlServer.executeOperation(
      {
        query: QUERY,
        variables: { id: manuscript.id },
      },
      {
        contextValue: {
          userId: user.id,
          req: {
            headers: {
              'group-id': group.id,
            },
          },
        },
      },
    )

    if (result.body.kind !== 'single') {
      throw new Error('Expected single result, got incremental')
    }

    const response = result.body.singleResult?.data?.manuscript as Manuscript
    const commentsResponse = response?.meta.comments
    expect(typeof commentsResponse).toBe('string')

    const parsedComments = JSON.parse(commentsResponse as unknown as string)
    expect(parsedComments).toHaveLength(2)
    expect(parsedComments[0].id).toEqual(comments[0].id)
    expect(parsedComments[1].id).toEqual(comments[1].id)
  })

  it('updates wax comments', async () => {
    const group = await Group.insert({})
    const user = await User.insert({})

    await Config.insert({
      active: true,
      groupId: group.id,
      formData: {},
    })

    const manuscript = await Manuscript.insert({
      groupId: group.id,
      submission: {},
      meta: {
        comments: [],
      },
    })

    const team = await Team.insert({
      role: 'groupManager',
      displayName: 'Group Manager',
      objectId: group.id,
      objectType: 'group',
    })

    await Team.addMember(team.id, user.id)

    const QUERY = gql`
      mutation UpdateManuscript($id: ID!, $input: String!) {
        updateManuscript(id: $id, input: $input) {
          id
          meta {
            comments
          }
        }
      }
    `

    const gqlServer = await createGraphqlTestServer()

    await gqlServer.executeOperation(
      {
        query: QUERY,
        variables: {
          id: manuscript.id,
          input: JSON.stringify({
            meta: {
              source: '<p>hello</p>',
              comments: JSON.stringify(comments),
            },
          }),
        },
      },
      {
        contextValue: {
          userId: user.id,
          req: {
            headers: {
              'group-id': group.id,
            },
          },
        },
      },
    )

    const updatedManuscript = await Manuscript.findById(manuscript.id)
    const { comments: writtenComments } = updatedManuscript.meta
    expect(writtenComments).toHaveLength(2)
    expect(writtenComments && writtenComments[0].id).toBe(comments[0].id)
    expect(writtenComments && writtenComments[1].id).toBe(comments[1].id)
  })

  it('returns every published version of a manuscript with allVersions', async () => {
    const group = await Group.insert({})
    const day = 24 * 60 * 60 * 1000

    // Fetched again for the shortId the database gave it, shared by its versions
    const first = await Manuscript.findById(
      (
        await Manuscript.insert({
          groupId: group.id,
          status: 'published',
          published: new Date(Date.now() - 2 * day).toISOString(),
          meta: {},
        })
      ).id,
    )

    const second = await Manuscript.insert({
      groupId: group.id,
      parentId: first.id,
      shortId: first.shortId,
      status: 'published',
      published: new Date(Date.now() - day).toISOString(),
      meta: {},
    })

    // In revision, so never sent
    await Manuscript.insert({
      groupId: group.id,
      parentId: first.id,
      shortId: first.shortId,
      status: 'revising',
      meta: {},
    })

    const QUERY = gql`
      query PublishedSinceDate($allVersions: Boolean) {
        manuscriptsPublishedSinceDate(allVersions: $allVersions) {
          id
          shortId
        }
      }
    `

    const gqlServer = await createGraphqlTestServer()

    const publishedIds = async (
      allVersions?: boolean,
    ): Promise<string[] | undefined> => {
      const result = await gqlServer.executeOperation(
        { query: QUERY, variables: { allVersions } },
        { contextValue: { req: { headers: { 'group-id': group.id } } } },
      )

      if (result.body.kind !== 'single') {
        throw new Error('Expected single result, got incremental')
      }

      expect(result.body.singleResult.errors).toBeUndefined()

      return (
        result.body.singleResult.data?.manuscriptsPublishedSinceDate as {
          id: string
        }[]
      )?.map(m => m.id)
    }

    expect(await publishedIds()).toEqual([second.id])
    expect(await publishedIds(false)).toEqual([second.id])
    expect(await publishedIds(true)).toEqual([second.id, first.id])
  })
})
