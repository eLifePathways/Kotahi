/* eslint-disable react/prop-types */

import { useState } from 'react'
import styled from 'styled-components'
import { useTranslation } from 'react-i18next'

import { grid } from '@coko/client'
import Page from '../../../ui/shared/Page'
import ManuscriptsTable from '../../../ui/shared/ManuscriptsTable'
import useManuscriptsTable from '../../../pages/hooks/useManuscriptsTable'

import MessageContainer from '../../component-chat/src/MessageContainer'
import { Chat } from '../../../ui/base/Icons'
import PanelExpandButton from '../../../ui/shared/PanelExpandButton'
import {
  ActionButton,
  Columns,
  Container,
  ScrollableContent,
} from '../../shared'
import { ControlsContainer } from './style'

const OuterContainer = styled(Container)`
  overflow: hidden;
  padding: 0;
  height: 100%;
`

const ManuscriptsColumns = styled(Columns)`
  height: 100%;
`

const ManuscriptsPane = styled.div`
  height: 100%;
  overflow-y: auto;
`

const FlexRow = styled.div`
  display: flex;
  gap: ${grid(2)};
  justify-content: flex-end;
  margin-bottom: ${grid(2)};
`

const TableWrapper = styled.div`
  padding: ${grid(3)} ${grid(2)};
`

const Manuscripts = props => {
  const {
    hideManuscriptsChat,
    importManuscripts,
    isImporting,
    shouldAllowBulkImport,
    currentUser,
    chatProps,
    groupManagerDiscussionChannel,
    channels,
    initialChatExpanded,
    onAdminChatChange,
  } = props

  const { t } = useTranslation()

  const channelData = chatProps?.channelsData?.find(
    channel => channel?.channelId === groupManagerDiscussionChannel?.id,
  )

  const [isAdminChatOpen, setIsAdminChatOpen] = useState(initialChatExpanded)

  const { ...tableProps } = useManuscriptsTable('admin')

  const toggleAdminChat = () => {
    const isExpanded = !isAdminChatOpen
    setIsAdminChatOpen(isExpanded)
    onAdminChatChange(isExpanded)
  }

  return (
    <ManuscriptsColumns>
      <Page
        title={t(
          tableProps.viewingArchived
            ? 'manuscriptsPage.archivedManuscripts'
            : 'manuscriptsPage.Manuscripts',
        )}
      >
        <OuterContainer>
          <ManuscriptsPane>
            <FlexRow>
              <ControlsContainer>
                {shouldAllowBulkImport && !tableProps.viewingArchived && (
                  <ActionButton
                    onClick={importManuscripts}
                    status={
                      isImporting ? t('manuscriptsPage.importPending') : ''
                    }
                  >
                    {isImporting
                      ? t('manuscriptsPage.Refreshing')
                      : t('manuscriptsPage.Refresh')}
                  </ActionButton>
                )}

                <PanelExpandButton
                  count={channelData?.unreadMessagesCount}
                  data-testid="expand-chat"
                  icon={<Chat aria-hidden />}
                  isOpen={isAdminChatOpen}
                  label={t('chat.Show group manager discussion')}
                  onClick={toggleAdminChat}
                />
              </ControlsContainer>
            </FlexRow>

            <ScrollableContent>
              <TableWrapper>
                <ManuscriptsTable {...tableProps} />
              </TableWrapper>
            </ScrollableContent>
          </ManuscriptsPane>
        </OuterContainer>
      </Page>

      {!hideManuscriptsChat && (
        <MessageContainer
          channelId={groupManagerDiscussionChannel?.id}
          channels={channels}
          chatProps={chatProps}
          currentUser={currentUser}
          isOpen={isAdminChatOpen}
          onToggle={toggleAdminChat}
        />
      )}
    </ManuscriptsColumns>
  )
}

export default Manuscripts
