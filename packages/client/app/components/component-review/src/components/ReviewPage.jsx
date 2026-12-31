import { useContext } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import PropTypes from 'prop-types'
import { useMutation, useQuery, useSubscription } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { ConfigContext } from '../../../config/src'
import ReviewLayout from './review/ReviewLayout'
import { AccessErrorPage, Heading, Page } from '../../../shared'
import Spinner from '../../../../ui/shared/Spinner'
import manuscriptVersions from '../../../../shared/manuscript_versions'
import {
  UPDATE_PENDING_COMMENT,
  COMPLETE_COMMENTS,
  COMPLETE_COMMENT,
  DELETE_PENDING_COMMENT,
  UPDATE_REVIEWER_STATUS,
  CREATE_FILE,
  DELETE_FILE,
  UPDATE_REVIEW,
  MANUSCRIPT,
  REVIEW_FORM_UPDATED,
} from '../../../../queries'
import useChat from '../../../../hooks/useChat'
import useStoredToggle from '../../../../hooks/useStoredToggle'
import { collapseTimeMs } from '../../../../ui/constants'
import { useCurrentUser } from '../../../../pages/hooks/useCurrentUser'

import { getCurrentUserReview } from './review/util'

const ReviewPage = () => {
  const params = useParams()
  const { t } = useTranslation()
  const currentUser = useCurrentUser()

  const config = useContext(ConfigContext)
  const { urlFrag } = config

  const [updateReviewMutation] = useMutation(UPDATE_REVIEW)
  const [updateReviewerStatus] = useMutation(UPDATE_REVIEWER_STATUS)
  const [createFile] = useMutation(CREATE_FILE)
  const [updatePendingComment] = useMutation(UPDATE_PENDING_COMMENT)
  const [completeComments] = useMutation(COMPLETE_COMMENTS)
  const [completeComment] = useMutation(COMPLETE_COMMENT)
  const [deletePendingComment] = useMutation(DELETE_PENDING_COMMENT)

  const [deleteFile] = useMutation(DELETE_FILE, {
    update(cache, { data: { deleteFile: fileToDelete } }) {
      const id = cache.identify({
        __typename: 'File',
        id: fileToDelete,
      })

      cache.evict({ id })
    },
  })

  const { loading, error, data } = useQuery(MANUSCRIPT, {
    variables: {
      id: params.version,
      groupId: config.groupId,
    },
    partialRefetch: true,
  })

  // Count In the Collaborative Reviews and choose the correct one.
  const currentUserReview = getCurrentUserReview(data?.manuscript, currentUser)

  useSubscription(REVIEW_FORM_UPDATED, {
    variables: {
      formId: currentUserReview.id,
    },
    skip: loading || !currentUserReview.isCollaborative,
    onSubscriptionData: async ({
      subscriptionData: {
        data: {
          reviewFormUpdated: { id },
        },
      },
      client,
    }) => {
      const {
        data: {
          manuscript: { reviews },
        },
      } = await client.query({
        query: MANUSCRIPT,
        variables: {
          id: params.version,
          groupId: config.groupId,
        },
        fetchPolicy: 'network-only',
      })

      const objectId = client.cache.identify({
        __typename: 'Review',
        id,
      })

      const reviewFormUpdated = reviews.find(rv => rv.id === id)

      client.cache.modify({
        id: objectId,
        fields: {
          jsonData() {
            return reviewFormUpdated.jsonData
          },
        },
      })
    },
  })

  let editorialChannelId

  if (
    Array.isArray(data?.manuscript.channels) &&
    data?.manuscript.channels.length
  ) {
    const editorialChannel = data?.manuscript.channels.find(
      c => c.type === 'editorial',
    )

    editorialChannelId = editorialChannel?.id
  }

  const {
    hideDiscussionFromReviewers,
    hideDiscussionFromEditorsReviewersAuthors,
  } = config?.discussionChannel || {}

  const hideReviewerChat =
    hideDiscussionFromReviewers || hideDiscussionFromEditorsReviewersAuthors

  const channels = [
    ...(hideReviewerChat
      ? []
      : [
          {
            id: editorialChannelId,
            name: t('chat.Discussion with editorial team'),
            type: 'editorial',
          },
        ]),
  ]

  const chatProps = useChat(channels)

  const [isChatOpen, toggleChat] = useStoredToggle(
    'chatPanelExpanded:review',
    false,
  )

  const onChatToggle = () => {
    toggleChat()
    // Deferred past the panel's own collapse/expand transition so refetching
    // unread data doesn't compete with it for frames.
    setTimeout(chatProps.refreshUnreadData, collapseTimeMs)
  }

  const [commentsOpen, toggleComments] = useStoredToggle(
    'commentsPanelExpanded:review',
    false,
  )

  if ((loading && !data) || currentUser === null) {
    return <Spinner fullpage />
  }

  if (error) {
    console.warn(error.message)
    return (
      <Page>
        <Heading>This review is no longer accessible.</Heading>
      </Page>
    )
  }

  const { manuscript, threadedDiscussions } = data
  // We shouldn't arrive at this page with a subsequent/child manuscript ID. If we do, redirect to the parent/original ID
  if (manuscript.parentId)
    return (
      <Navigate
        replace
        to={`${urlFrag}/versions/${manuscript.parentId}/review`}
      />
    )

  if (!data.versionsOfManuscriptCurrentUserIsReviewerOf.length)
    return <AccessErrorPage message={t('reviewPage.unauthorized')} />

  const versions = manuscriptVersions(manuscript)

  const submissionForm = data.submissionForm?.structure ?? {
    name: '',
    children: [],
    description: '',
    haspopup: 'false',
  }

  const reviewForm = data.reviewForm?.structure ?? {
    name: '',
    children: [],
    description: '',
    haspopup: 'false',
  }

  const decisionForm = data.decisionForm?.structure ?? {
    name: '',
    children: [],
    description: '',
    haspopup: 'false',
  }

  const channelId = manuscript.channels.find(c => c.type === 'editorial')?.id
  if (!channelId)
    console.error(
      `Malformed channels in manuscript ${manuscript.id}:`,
      manuscript.channels,
    )

  const threadedDiscussionProps = {
    threadedDiscussions,
    updatePendingComment,
    completeComment,
    completeComments,
    deletePendingComment,
    currentUser,
    firstVersionManuscriptId: manuscript.parentId || manuscript.id,
  }

  return (
    <ReviewLayout
      channelId={channelId}
      channels={channels}
      chatProps={chatProps}
      commentsOpen={commentsOpen}
      createFile={createFile}
      currentUser={currentUser}
      currentUserReview={currentUserReview}
      decisionForm={decisionForm}
      deleteFile={deleteFile}
      hideChat={hideReviewerChat}
      isChatOpen={isChatOpen}
      onChatToggle={onChatToggle}
      onCommentsToggle={toggleComments}
      reviewForm={reviewForm}
      submissionForm={submissionForm}
      threadedDiscussionProps={threadedDiscussionProps}
      updateReviewerStatus={updateReviewerStatus}
      updateReviewMutation={updateReviewMutation}
      versions={versions}
      versionsOfManuscriptCurrentUserIsReviewerOf={
        data.versionsOfManuscriptCurrentUserIsReviewerOf
      }
    />
  )
}

ReviewPage.propTypes = {
  currentUser: PropTypes.shape({
    id: PropTypes.string.isRequired,
  }).isRequired,
  // match: ReactRouterPropTypes.match.isRequired,
  // history: ReactRouterPropTypes.history.isRequired,
}

export default ReviewPage
