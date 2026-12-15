import { useTransaction } from '@coko/server'
import Config from '../config.model.js'

/**
 * Every config gets CMS settings, so the CMS endpoint can be set for any
 * instance. Existing CMS settings are left alone.
 * @returns {void}
 */
export async function up(): Promise<void> {
  return useTransaction(async trx => {
    const { result: configs } = await Config.find({}, { trx })

    await Promise.all(
      configs.map(async config => {
        const { formData } = config

        if (!formData || formData.publishing?.cms) return

        formData.publishing = { ...formData.publishing, cms: {} }

        await Config.patchAndFetchById(config.id, { formData }, { trx })
      }),
    )
  })
}

/**
 * CMS settings that hold the PDF flag belong to the earlier migration and
 * are kept; any others are removed.
 * @returns {void}
 */
export async function down(): Promise<void> {
  return useTransaction(async trx => {
    const { result: configs } = await Config.find({}, { trx })

    await Promise.all(
      configs.map(async config => {
        const { formData } = config
        const cms = formData?.publishing?.cms

        if (!cms || 'generatePdfsOnPublish' in cms) return

        delete formData.publishing.cms

        await Config.patchAndFetchById(config.id, { formData }, { trx })
      }),
    )
  })
}
