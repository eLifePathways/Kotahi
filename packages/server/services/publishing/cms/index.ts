import CmsConnector from '../../connectors/CmsConnector'

/**
 * Calls on the CMS to refresh its published manuscripts for the given group.
 * Throws if the CMS could not be reached or refused the request.
 * @param groupId The target Group's ID
 * @returns whether the CMS was synced; false if the group has no CMS set up
 */
const syncCms = async (groupId: string): Promise<boolean> => {
  const cms = await CmsConnector.forGroup(groupId)
  if (!cms) return false

  await cms.sync()
  return true
}

export { syncCms }
