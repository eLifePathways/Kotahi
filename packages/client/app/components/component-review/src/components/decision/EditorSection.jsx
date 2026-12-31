/* eslint-disable react-hooks/rules-of-hooks */

/* eslint-disable react/prop-types */

import { useContext, useMemo, useState } from 'react'
import PropTypes from 'prop-types'
import styled from 'styled-components'
import { useTranslation } from 'react-i18next'
import { th } from '@coko/client'
import { ManuscriptWaxEditor } from '../../../../../ui/wax'
import { ConfigContext } from '../../../../config/src'
import { Info } from '../style'
import { useGetSpecificFiles } from '../../../../asset-manager/src/queries'
import ModalContext from '../../../../asset-manager/src/ui/Modal/ModalContext'
import { isEditableManuscriptFile } from '../../../../../shared/manuscriptUtils'

const Wrapper = styled.div`
  background: ${th('color.backgroundA')};
  border-radius: ${th('borderRadius')};
  box-shadow: ${th('boxShadow200')};
  display: flex;
  flex-direction: column;
`

const EditorSection = ({
  manuscript,
  saveSource,
  saveComments,
  saveStatus,
  readonly = false,
  currentUser,
  editorSection,
  queryAI,
  suggesting,
  onSuggestingChange,
  commentsOpen,
  onCommentsToggle,
}) => {
  const {
    submission: { submissionPage = {} },
  } = useContext(ConfigContext)

  const [source, setSource] = useState(manuscript.meta.source)

  const handleSaveSource = html => {
    setSource(html)
    saveSource?.(html)
  }

  const {
    showModal,
    hideModal,
    modals,
    modalKey,
    data: modalData,
  } = useContext(ModalContext)

  const { client, query } = useGetSpecificFiles()

  const allowAuthorSubmitFormWithBlankEditor =
    submissionPage?.submitOptions === 'allowAuthorSubmitFormWithBlankEditor'

  const manuscriptFile = manuscript?.files?.find(file =>
    file.tags.includes('manuscript'),
  )

  const { t } = useTranslation()

  if (
    !isEditableManuscriptFile(manuscriptFile) &&
    allowAuthorSubmitFormWithBlankEditor === false
  )
    return <Info>{t('editorSection.noSupportedView')}</Info>

  const editorTeam = manuscript?.teams?.find(team => {
    return team.role.toLowerCase().includes('editor')
  })

  const authorTeam = manuscript?.teams?.find(team => {
    return team.role.toLowerCase().includes('author')
  })

  const currentUserIsAuthor =
    authorTeam && currentUser
      ? authorTeam.members.find(member => member.user.id === currentUser.id)
      : false

  const currentUserIsEditor =
    editorTeam && currentUser
      ? editorTeam.members.find(member => member.user.id === currentUser.id)
      : false

  const isAuthorMode = !!(currentUserIsAuthor && readonly)

  const config = useContext(ConfigContext)

  const editorType =
    editorSection === 'CPEditor' ? 'AiControlPanelEditor' : 'AiAuthorEditor'

  const groupIdentity = config?.groupIdentity

  const aiConfig = useMemo(
    () => ({
      AskAiContentTransformation: queryAI,
      AiOn: groupIdentity?.toggleAi && groupIdentity?.[editorType],
      FreeTextPromptsOn: groupIdentity?.AiFreeTextPrompts,
      CustomPromptsOn: groupIdentity?.customAiPrompts,
      CustomPrompts: groupIdentity?.customAiInputs || [],
    }),
    [queryAI, groupIdentity, editorType],
  )

  const onAssetManager = manuscriptId =>
    new Promise(resolve => {
      const handleImport = async selectedFileIds => {
        const { data } = await client.query({
          query,
          variables: { ids: selectedFileIds },
        })

        const { getSpecificFiles } = data

        const alteredFiles = getSpecificFiles.map(getSpecificFile => {
          const mediumSizeFile = getSpecificFile.storedObjects.find(
            storedObject => storedObject.type === 'medium',
          )

          return {
            source: mediumSizeFile.url,
            mimetype: mediumSizeFile.mimetype,
            ...getSpecificFile,
          }
        })

        hideModal()
        resolve(alteredFiles)
      }

      showModal('assetManagerEditor', {
        manuscriptId,
        withImport: true,
        handleImport,
      })
    })

  const ModalComponent = modals?.[modalKey]

  return (
    <>
      {modalKey && ModalComponent && (
        <ModalComponent
          data={modalData}
          hideModal={hideModal}
          isOpen={modalKey !== undefined}
        />
      )}
      <Wrapper>
        <ManuscriptWaxEditor
          aiConfig={aiConfig}
          canReplyToComments={!isAuthorMode}
          citationStyleName={config?.production?.citationStyles?.styleName}
          commentsOpen={commentsOpen}
          getComments={saveComments}
          manuscriptId={manuscript.id}
          onAssetManager={onAssetManager}
          onCommentsToggle={onCommentsToggle}
          onSuggestingChange={onSuggestingChange}
          readonly={readonly}
          saveSource={handleSaveSource}
          saveStatus={saveStatus}
          setComments={() => JSON.parse(manuscript.meta.comments) || []}
          suggesting={suggesting}
          useComments={
            !!(
              currentUserIsEditor ||
              currentUser.groupRoles.includes('groupAdmin') ||
              currentUser.groupRoles.includes('groupManager') ||
              (currentUserIsAuthor && readonly)
            )
          }
          user={currentUser}
          value={source}
        />
      </Wrapper>
    </>
  )
}

EditorSection.propTypes = {
  manuscript: PropTypes.shape({
    files: PropTypes.arrayOf(
      PropTypes.shape({
        storedObjects: PropTypes.arrayOf(PropTypes.object.isRequired),
        tags: PropTypes.arrayOf(PropTypes.string.isRequired),
      }),
    ),
    meta: PropTypes.shape({
      source: PropTypes.string,
    }).isRequired,
  }).isRequired,
  readonly: PropTypes.bool,
  suggesting: PropTypes.bool,
  onSuggestingChange: PropTypes.func,
  commentsOpen: PropTypes.bool,
  onCommentsToggle: PropTypes.func,
}

export default EditorSection
