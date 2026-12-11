const { pdfHandler } = require('../../../controllers/pdfExport.controllers')

const { generateCss } = require('../../../utils/applyTemplate')

module.exports = {
  Query: {
    convertToPdf: async (_, { manuscriptId }) => {
      const outUrl = await pdfHandler(manuscriptId)

      return { pdfUrl: outUrl || 'busted!' }
    },

    builtCss: async () => {
      const css = await generateCss(true)
      return { css }
    },
  },
}
