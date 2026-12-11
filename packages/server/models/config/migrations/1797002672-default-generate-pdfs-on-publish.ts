import { useTransaction } from '@coko/server'
import Config from '../config.model.js'

const INSTANCES_WITH_CMS_PDFS = ['prc', 'journal']

/**
 * PRC and journal instances generate PDFs for the CMS on publish by default.
 * Configs that already have a value for the flag are left alone.
 * @returns {void}
 */
export async function up(): Promise<void> {
  return useTransaction(async trx => {
    const { result: configs } = await Config.find({}, { trx })

    await Promise.all(
      configs.map(async config => {
        const { formData } = config

        if (
          !INSTANCES_WITH_CMS_PDFS.includes(formData?.instanceName) ||
          formData.publishing?.cms?.generatePdfsOnPublish !== undefined
        ) {
          return
        }

        formData.publishing = {
          ...formData.publishing,
          cms: {
            ...formData.publishing?.cms,
            generatePdfsOnPublish: true,
          },
        }

        await Config.patchAndFetchById(config.id, { formData }, { trx })
      }),
    )
  })
}

/**
 * The flag did not exist before this migration, so it is removed from all
 * configs, along with the CMS settings if nothing else is left in them.
 * @returns {void}
 */
export async function down(): Promise<void> {
  return useTransaction(async trx => {
    const { result: configs } = await Config.find({}, { trx })

    await Promise.all(
      configs.map(async config => {
        const { formData } = config
        const cms = formData?.publishing?.cms

        if (!cms || !('generatePdfsOnPublish' in cms)) return

        delete cms.generatePdfsOnPublish

        if (Object.keys(cms).length === 0) delete formData.publishing.cms

        await Config.patchAndFetchById(config.id, { formData }, { trx })
      }),
    )
  })
}
