import { gql } from '@apollo/client'

export const CONVERT_TO_JATS = gql`
  query ConvertToJats($manuscriptId: String!) {
    convertToJats(manuscriptId: $manuscriptId) {
      xml
      zipLink
      error
    }
  }
`

export const CONVERT_TO_PDF = gql`
  query ConvertToPdf($manuscriptId: String!) {
    convertToPdf(manuscriptId: $manuscriptId) {
      pdfUrl
    }
  }
`
