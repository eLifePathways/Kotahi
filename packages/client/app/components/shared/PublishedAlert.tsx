import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Alert from './Alert'

type PublishedAlertProps = {
  isAdmin?: boolean
}

const PublishedAlert = ({ isAdmin }: PublishedAlertProps): ReactNode => {
  const { t } = useTranslation()

  return (
    <Alert
      bottomMargin={4}
      description={
        isAdmin
          ? t('decisionPage.decisionTab.unpublishManuscriptToEdit')
          : t('manuscriptSubmit.publishedManuscriptReadOnly')
      }
      message={t('manuscriptSubmit.publishedManuscript')}
      showIcon
      type="warning"
    />
  )
}

export default PublishedAlert
