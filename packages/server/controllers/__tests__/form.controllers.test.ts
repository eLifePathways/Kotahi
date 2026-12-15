import { describe, beforeAll, beforeEach, afterAll, it, expect } from 'vitest'
import { db, config, migrationManager } from '@coko/server'

import DbTestUtils from '../../models/DbTestUtils'
import Form from '../../models/form/form.model'
import Group from '../../models/group/group.model'
import { createForm, updateForm, updateFormElement } from '../form.controllers'

type Option = { id: string; label: string; value: string }

const INCOMPLETE = /needs a label and an internal name/

const YA_ID = '00000000-0000-4000-8000-000000000003'

const selectField = (options: Option[]): Record<string, unknown> => ({
  id: '00000000-0000-4000-8000-000000000001',
  component: 'Select',
  name: 'fruit',
  title: 'Fruit',
  options,
})

const banana = {
  id: '00000000-0000-4000-8000-000000000002',
  label: 'Banana',
  value: 'banana',
}

describe('form option guards', () => {
  let groupId: string

  const structure = (
    children: Record<string, unknown>[],
  ): Record<string, unknown> => ({
    name: 'Decision',
    description: null,
    haspopup: 'false',
    popuptitle: null,
    popupdescription: null,
    children,
  })

  // Through the controller, as the form builder does
  const insertForm = async (): Promise<Form> =>
    createForm({
      groupId,
      category: 'decision',
      purpose: 'decision',
      structure: structure([selectField([banana])]),
    })

  const storedOptions = async (formId: string): Promise<unknown> =>
    (await Form.findById(formId)).structure.children[0].options

  beforeAll(async () => {
    await config.init()
    db.init()
    await migrationManager.migrate()
  })

  beforeEach(async () => {
    await DbTestUtils.clearDb()
    groupId = (await Group.insert({})).id
  })

  afterAll(async () => {
    await DbTestUtils.clearDb()
  })

  // An internal name of spaces was trimmed to '' and stored; the form builder
  // then dropped the empty value, so every later save of the form failed
  it.each([
    ['an internal name of spaces', { id: YA_ID, label: 'ya', value: '   ' }],
    ['an empty internal name', { id: YA_ID, label: 'ya', value: '' }],
    ['an empty label', { id: YA_ID, label: '', value: 'ya' }],
  ])(
    'updateFormElement refuses an option with %s',
    async (_, option: Option) => {
      const form = await insertForm()

      await expect(
        updateFormElement(selectField([banana, option]), form.id),
      ).rejects.toThrow(INCOMPLETE)

      expect(await storedOptions(form.id)).toEqual([banana])
    },
  )

  it('updateForm refuses an option with a blank internal name', async () => {
    const form = await insertForm()

    await expect(
      updateForm({
        id: form.id,
        groupId,
        category: 'decision',
        purpose: 'decision',
        structure: structure([
          selectField([
            banana,
            {
              id: YA_ID,
              label: 'ya',
              value: ' ',
            },
          ]),
        ]),
      }),
    ).rejects.toThrow(INCOMPLETE)

    expect(await storedOptions(form.id)).toEqual([banana])
  })

  it('createForm refuses an option with a blank internal name', async () => {
    await expect(
      createForm({
        groupId,
        category: 'decision',
        purpose: 'decision',
        structure: structure([
          selectField([
            {
              id: YA_ID,
              label: 'ya',
              value: '',
            },
          ]),
        ]),
      }),
    ).rejects.toThrow(INCOMPLETE)

    expect((await Form.find({})).totalCount).toBe(0)
  })

  it('still saves complete options', async () => {
    const form = await insertForm()
    const apple = {
      id: '00000000-0000-4000-8000-000000000004',
      label: 'Apple',
      value: 'apple',
    }

    await updateFormElement(selectField([banana, apple]), form.id)

    expect(await storedOptions(form.id)).toEqual([banana, apple])
  })
})
