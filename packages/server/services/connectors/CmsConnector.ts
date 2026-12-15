import Config from '../../models/config/config.model'
import Connector, { type ConnectorOptions } from './Connector'

const CMS_TIMEOUT = 30000
const CMS_RETRIES = 2

type CmsConnectorOptions = ConnectorOptions & {
  groupId: string
}

class CmsConnector extends Connector {
  private readonly groupId: string

  constructor(options: CmsConnectorOptions) {
    const { groupId, ...rest } = options
    super(rest)

    this.groupId = groupId
  }

  // each group has its own cms endpoint, or none
  static async forGroup(groupId: string): Promise<CmsConnector | null> {
    const { formData } = await Config.getActive(groupId)
    const endpoint = formData.publishing.cms.endpoint

    if (!endpoint) return null

    return new CmsConnector({
      baseUrl: endpoint,
      groupId,
      timeout: CMS_TIMEOUT,
      retries: CMS_RETRIES,
    })
  }

  // asks the cms to pull the group's published manuscripts from kotahi
  async sync(): Promise<void> {
    await this.request('/api/kotahi/sync', {
      method: 'POST',
      body: { groupId: this.groupId },
    })
  }
}

export default CmsConnector
