/* eslint-disable react-hooks/exhaustive-deps, react-hooks/use-memo */
/* eslint-disable react/prop-types */

import { useCallback, useContext, useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import styled from 'styled-components'
import { set, debounce } from 'lodash'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { th } from '@coko/client'
import { ConfigContext } from '../../../config/src'
import DecisionAndReviews from './DecisionAndReviews'
import CreateANewVersion from './CreateANewVersion'
import ReadonlyFormTemplate from '../../../component-review/src/components/metadata/ReadonlyFormTemplate'
import MessageContainer from '../../../component-chat/src/MessageContainer'
import ChatPanelExpandButton from '../../../../ui/shared/ChatPanelExpandButton'

import {
  VersionSwitcher,
  HiddenTabs,
  Columns,
  Manuscript,
  ErrorBoundary,
  SectionContent,
  PublishedAlert,
} from '../../../shared'

// TODO: Improve the import, perhaps a shared component?
import EditorSection from '../../../component-review/src/components/decision/EditorSection'
import AssignEditorsReviewers from './assignEditors/AssignEditorsReviewers'
import AssignEditor from './assignEditors/AssignEditor'
import SubmissionForm from './SubmissionForm'

const TabPanel = styled.div`
  background: ${th('color.backgroundA')};
  border-radius: ${th('borderRadius')};
  box-shadow: ${th('boxShadow200')};

  ${SectionContent} {
    box-shadow: none;
  }
`

const FloatingChatPanelExpandButton = styled(ChatPanelExpandButton)`
  margin-top: 16px;
  position: absolute;
  right: 18px;
`

const createBlankSubmissionBasedOnForm = form => {
  const allBlankedFields = {}
  const fieldNames = form.children.map(field => field.name)
  fieldNames.forEach(fieldName => set(allBlankedFields, fieldName, ''))
  return allBlankedFields.submission ?? {}
}

const Submit = ({
  versions = [],
  decisionForm,
  reviewForm,
  submissionForm,
  createNewVersion,
  currentUser = { groupRoles: [] },
  onChange,
  republish,
  onSubmit,
  channelId,
  chatProps,
  hideChat = false,
  // parent,
  channels,
  updateManuscript,
  createFile,
  deleteFile,
  setShouldPublishField,
  threadedDiscussionProps,
  manuscriptLatestVersionId,
  validateDoi,
  validateSuffix,
  validationOrcid,
  initialChatExpanded,
  onDiscussionVisibilityChange,
}) => {
  const config = useContext(ConfigContext)
  const location = useLocation()

  // The evaluation flow edits and republishes published manuscripts
  const isEvaluation = location.pathname.includes('/evaluation')
  const isGroupAdmin = currentUser.groupRoles.includes('groupAdmin')

  const channelData = chatProps?.channelsData?.find(
    channel => channel?.channelId === channelId,
  )

  const [isSubmisionDiscussionVisible, setIsSubmisionDiscussionVisible] =
    useState(initialChatExpanded)

  const allowAuthorsSubmitNewVersion =
    config?.submission?.allowAuthorsSubmitNewVersion

  const decisionSections = []

  const submissionValues = createBlankSubmissionBasedOnForm(submissionForm)

  const handleSave = (source, versionId) =>
    updateManuscript(versionId, { meta: { source } })

  const handleSaveComments = (comments, versionId) =>
    updateManuscript(versionId, {
      meta: { comments: JSON.stringify(comments) },
    })

  const { t } = useTranslation()
  const debouncedSave = useCallback(debounce(handleSave, 2000), [])

  const debouncedSaveComments = useCallback(
    debounce(handleSaveComments, 500),
    [],
  )

  useEffect(() => {
    debouncedSave.flush()
    return () => debouncedSave.flush()
  }, [versions.length])

  versions.forEach(({ manuscript: version, label }, index) => {
    const isLockedByPublishing =
      index === 0 && !!version.published && !isEvaluation

    const userCanEditManuscriptAndFormData =
      index === 0 &&
      !isLockedByPublishing &&
      (['new', 'revising'].includes(version.status) ||
        (isGroupAdmin && version.status !== 'rejected'))

    const editorSection = {
      content: (
        <EditorSection
          currentUser={currentUser}
          manuscript={version}
          readonly={!userCanEditManuscriptAndFormData}
          saveComments={comments => {
            debouncedSaveComments(comments, version.id)
          }}
          saveSource={source => {
            debouncedSave(source, version.id)
          }}
        />
      ),
      key: `editor`,
      label: t('manuscriptSubmit.Manuscript text'),
    }

    let decisionSection

    const selectedManuscriptVersionId = version.id

    const threadedDiscussionExtendedProps = {
      ...threadedDiscussionProps,
      manuscriptLatestVersionId,
      selectedManuscriptVersionId,
    }

    if (userCanEditManuscriptAndFormData) {
      Object.assign(submissionValues, version.submission)

      const versionValues = {
        ...version,
        submission: submissionValues,
      }

      const submissionProps = {
        versionValues,
        form: submissionForm,
        onSubmit,
        onChange,
        republish,
        manuscript: version,
        createFile,
        deleteFile,
        setShouldPublishField,
        threadedDiscussionExtendedProps,
        validateDoi,
        validateSuffix,
        validationOrcid,
      }

      decisionSection = {
        content: (
          <TabPanel>
            <SubmissionForm {...submissionProps} />
          </TabPanel>
        ),
        key: version.id,
        label: t('manuscriptSubmit.Edit submission info'),
      }
    } else {
      decisionSection = {
        content: (
          <TabPanel>
            <DecisionAndReviews
              allowAuthorsSubmitNewVersion={allowAuthorsSubmitNewVersion}
              createFile={createFile}
              currentUser={currentUser}
              decisionForm={decisionForm}
              deleteFile={deleteFile}
              manuscript={version}
              reviewForm={reviewForm}
              threadedDiscussionProps={threadedDiscussionExtendedProps}
            />
            <ReadonlyFormTemplate
              form={submissionForm}
              formData={version}
              manuscript={version}
              showEditorOnlyFields={false}
              threadedDiscussionProps={threadedDiscussionExtendedProps}
              title={t('manuscriptSubmit.Metadata')}
            />
          </TabPanel>
        ),
        key: version.id,
        label: t('manuscriptSubmit.Submitted info'),
      }
    }

    const tabSections = []

    tabSections.push(decisionSection, editorSection)

    decisionSections.push({
      content: (
        <>
          {isLockedByPublishing && <PublishedAlert isAdmin={isGroupAdmin} />}
          {['preprint2'].includes(config.instanceName) && (
            <AssignEditorsReviewers
              AssignEditor={AssignEditor}
              manuscript={version}
            />
          )}
          {index === 0 &&
            !['revising', 'new'].includes(version.status) &&
            (allowAuthorsSubmitNewVersion || version.status === 'revise') && (
              <CreateANewVersion
                allowAuthorsSubmitNewVersion={allowAuthorsSubmitNewVersion}
                createNewVersion={createNewVersion}
                manuscript={version}
              />
            )}
          <HiddenTabs
            defaultActiveKey={version.id}
            sections={tabSections}
            shouldFillFlex
          />
        </>
      ),
      key: version.id,
      label,
    })
  })

  const toggleSubmisionDiscussionVisibility = () => {
    const isExpanded = !isSubmisionDiscussionVisible
    setIsSubmisionDiscussionVisible(isExpanded)
    onDiscussionVisibilityChange(isExpanded)
  }

  return (
    <Columns>
      <Manuscript>
        <ErrorBoundary>
          <VersionSwitcher
            fullWidth={hideChat}
            key={decisionSections.length}
            versions={decisionSections}
          />
        </ErrorBoundary>
      </Manuscript>
      {!hideChat && (
        <>
          <MessageContainer
            channelId={channelId}
            channels={channels}
            chatProps={chatProps}
            currentUser={currentUser}
            isOpen={isSubmisionDiscussionVisible}
            onToggle={toggleSubmisionDiscussionVisibility}
          />
          <FloatingChatPanelExpandButton
            isOpen={isSubmisionDiscussionVisible}
            onClick={toggleSubmisionDiscussionVisibility}
            unreadCount={channelData?.unreadMessagesCount}
          />
        </>
      )}
    </Columns>
  )
}

const formPropTypes = PropTypes.shape({
  name: PropTypes.string.isRequired,
  description: PropTypes.string,
  children: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      sectioncss: PropTypes.string,
      id: PropTypes.string.isRequired,
      component: PropTypes.string.isRequired,
      group: PropTypes.string,
      placeholder: PropTypes.string,
      validate: PropTypes.arrayOf(PropTypes.object.isRequired),
      validateValue: PropTypes.objectOf(
        PropTypes.oneOfType([
          PropTypes.string.isRequired,
          PropTypes.number.isRequired,
        ]).isRequired,
      ),
      readonly: PropTypes.bool,
    }).isRequired,
  ).isRequired,
  popuptitle: PropTypes.string,
  popupdescription: PropTypes.string,
  haspopup: PropTypes.string.isRequired, // bool as string
})

Submit.propTypes = {
  versions: PropTypes.arrayOf(
    PropTypes.shape({
      manuscript: PropTypes.objectOf(PropTypes.any),
      label: PropTypes.string,
    }),
  ).isRequired,
  submissionForm: formPropTypes.isRequired,
  decisionForm: formPropTypes.isRequired,
  reviewForm: formPropTypes.isRequired,
  createNewVersion: PropTypes.func.isRequired,
  currentUser: PropTypes.shape({
    groupRoles: PropTypes.arrayOf(PropTypes.string.isRequired).isRequired,
  }),
  hideChat: PropTypes.bool,
  parent: PropTypes.shape({
    channels: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        type: PropTypes.string.isRequired,
      }),
    ),
  }),
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  republish: PropTypes.func.isRequired,
  match: PropTypes.shape({
    url: PropTypes.string.isRequired,
  }).isRequired,
  updateManuscript: PropTypes.func.isRequired,
}

export default Submit
