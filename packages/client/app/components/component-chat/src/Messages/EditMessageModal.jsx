/* eslint-disable react/prop-types */

import { useState } from 'react'
import styled from 'styled-components'
import { useTranslation } from 'react-i18next'
import Modal from '../../../component-modal/src/Modal'
import { ActionButton, LooseRow } from '../../../shared'
import IsolatedMessageWithDetails from './IsolatedMessageWithDetails'
import { hasValue } from '../../../../shared/htmlUtils'

const ExtendedModal = styled(Modal)`
  /* overriding overflow and z-index to ensure editor controls with dropdowns show up nicely */

  /* modal content */
  /* stylelint-disable-next-line declaration-no-important */
  overflow: visible !important;

  /* modal container */
  > div {
    /* stylelint-disable-next-line declaration-no-important */
    overflow: visible !important;
    z-index: 10001;
  }
`

const EditMessageModal = ({ close, onConfirm, message }) => {
  const [updatedContent, setUpdatedContent] = useState(message.content)
  const { t } = useTranslation()

  const isUnchangedOrEmpty = html => !hasValue(html) || html === message.content

  const handleSave = () => onConfirm(updatedContent)

  const saveIsDisabled = isUnchangedOrEmpty(updatedContent)

  const onEnterPress = html => {
    if (isUnchangedOrEmpty(html)) close()
    else onConfirm(html)
  }

  return (
    <ExtendedModal
      isOpen
      onClose={close}
      rightActions={
        <LooseRow>
          <ActionButton disabled={saveIsDisabled} onClick={handleSave} primary>
            {t('common.Save')}
          </ActionButton>
          <ActionButton onClick={close}>
            {t('modals.editMessage.cancel')}
          </ActionButton>
        </LooseRow>
      }
      title={t('modals.editMessage.Edit message')}
    >
      <IsolatedMessageWithDetails
        message={message}
        onChange={setUpdatedContent}
        onEnterPress={onEnterPress}
      />
    </ExtendedModal>
  )
}

export default EditMessageModal
