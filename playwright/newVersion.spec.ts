import { test, expect } from './utils/fixtures'

// The submitter's "Submit a new version" button is only shown when the group
// always allows new versions or an editor asked for a revision. The server
// checks the same rule again (createNewVersion in
// packages/server/controllers/manuscript/manuscript.controllers.js), since the
// submitter's page may be out of date by the time they click.

test.describe('submitting a new version', () => {
  test('the submitter cannot submit a new version from a stale page after the decision changed', async ({
    api,
    page,
    loginAs,
    navigateTo,
  }) => {
    // The test group's config has allowAuthorsSubmitNewVersion: false, so only
    // a revise decision lets the submitter start a new version
    const { username: author } = await api.createGroupUser('author')

    const {
      manuscriptIds: [manuscriptId],
    } = await api.createManuscripts({ amount: 1, submitter: author })

    await api.patchManuscript({
      manuscriptId,
      patch: { status: 'revise', decision: 'revise' },
    })

    await loginAs(author)
    await navigateTo(`/versions/${manuscriptId}/submit`)

    const newVersionButton = page.getByTestId(
      'create-new-manuscript-version-button',
    )

    await expect(newVersionButton).toBeVisible({ timeout: 15000 })

    // An editor changes the decision while the submitter still has the page open
    await api.patchManuscript({
      manuscriptId,
      patch: { status: 'accepted', decision: 'accept' },
    })

    await newVersionButton.click()

    await expect(page.locator('.ant-notification-notice')).toContainText(
      'This manuscript can no longer take a new version.',
    )

    await expect(page.getByText('Current version (2)')).toBeHidden()

    // Nothing was saved: after a reload there is still only one version, and
    // the button is gone
    await page.reload()

    await expect(page.getByText('Current version (1)')).toBeVisible({
      timeout: 15000,
    })

    await expect(newVersionButton).toBeHidden()
  })
})
