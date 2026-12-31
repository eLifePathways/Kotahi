import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Tabs, Tooltip } from 'antd'
import type { Command, EditorState } from 'prosemirror-state'
import styled from 'styled-components'
import { grid, th } from '@coko/client'

import {
  BackMatter,
  BackMatterFilled,
  FrontMatter,
  FrontMatterFilled,
} from '../../base/Icons'

import { setBlockType, useWax } from '../editor'
import { insertCallout, setReference } from '../features/citation'
import { jatsCommands } from '../features/jatsTags'
import { canSetTitle } from '../features/title'
import CommandButton from './toolbar/CommandButton'

type Tool = {
  key: string
  label: string
  command: Command
  node?: string
  mark?: string
  isAllowed?: (state: EditorState) => boolean
}

type Group = { key: string; title: string; tools: Tool[] }

const jats = (key: keyof typeof jatsCommands, label: string): Tool => ({
  key,
  label,
  command: jatsCommands[key].run,
  node: jatsCommands[key].node,
  mark: jatsCommands[key].mark,
})

const frontMatter: Group[] = [
  {
    key: 'frontMatter',
    title: 'waxEditor.Front matter',
    tools: [
      jats('frontMatter', 'waxEditor.Front matter'),
      {
        key: 'title',
        label: 'Title',
        command: setBlockType('title'),
        node: 'title',
        isAllowed: canSetTitle,
      },
      jats('abstract', 'waxEditor.Abstract'),
    ],
  },
  {
    key: 'funding',
    title: 'waxEditor.Funding Group',
    tools: [
      jats('fundingSource', 'waxEditor.Funding source'),
      jats('awardId', 'waxEditor.Award ID'),
      jats('fundingStatement', 'waxEditor.Funding statement'),
    ],
  },
  {
    key: 'keywords',
    title: 'waxEditor.Keywords',
    tools: [
      jats('keywordList', 'waxEditor.Keyword list'),
      jats('keyword', 'waxEditor.Keyword'),
    ],
  },
]

const backMatter: Group[] = [
  {
    key: 'appendices',
    title: 'waxEditor.Appendices',
    tools: [jats('appendix', 'waxEditor.Appendix')],
  },
  {
    key: 'acknowledgements',
    title: 'waxEditor.Acknowledgements',
    tools: [jats('acknowledgements', 'waxEditor.Acknowledgements')],
  },
  {
    key: 'glossary',
    title: 'waxEditor.Glossary',
    tools: [
      jats('glossarySection', 'waxEditor.Glossary section'),
      jats('glossaryTerm', 'waxEditor.Glossary term'),
    ],
  },
  {
    key: 'citations',
    title: 'waxEditor.Citations',
    tools: [
      jats('refList', 'waxEditor.Reference list'),
      {
        key: 'reference',
        label: 'waxEditor.Reference',
        command: setReference,
        node: 'reference',
      },
      {
        key: 'callout',
        label: 'waxEditor.citation.citation',
        command: insertCallout,
      },
    ],
  },
]

const sections = [
  {
    key: 'front',
    title: 'waxEditor.Front matter tools',
    groups: frontMatter,
    Icon: FrontMatter,
    ActiveIcon: FrontMatterFilled,
  },
  {
    key: 'back',
    title: 'waxEditor.Back matter tools',
    groups: backMatter,
    Icon: BackMatter,
    ActiveIcon: BackMatterFilled,
  },
]

const TabIcon = styled.span`
  display: inline-flex;
  font-size: ${th('fontSizeHeading5')};
`

const Hidden = styled.span`
  clip-path: inset(50%);
  height: 1px;
  overflow: hidden;
  position: absolute;
  white-space: nowrap;
  width: 1px;
`

const Menu = styled.nav`
  min-width: ${grid(40)};
`

const PaddedTabs = styled(Tabs)`
  .ant-tabs-nav {
    padding: ${grid(2)} ${grid(4)} 0;
  }

  .ant-tabs-content-holder {
    padding: 0 ${grid(4)} ${grid(4)};
  }
`

const Groups = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${grid(2)};
`

const Section = styled.section`
  padding: ${grid(1)} 0;
`

const GroupTitle = styled.h4`
  font-size: ${th('fontSizeBaseSmall')};
  margin: 0 0 ${grid(0.5)};
`

const Tools = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
`

const ToolButton = styled(CommandButton)`
  justify-content: flex-start;
`

type JatsSideMenuProps = {
  className?: string
}

const JatsSideMenu = ({ className }: JatsSideMenuProps): ReactNode => {
  const { t } = useTranslation()
  const { isMarkActive, isNodeActive } = useWax()
  const [activeKey, setActiveKey] = useState(sections[0].key)

  const renderGroups = (groups: Group[]): ReactNode => (
    <Groups>
      {groups.map(group => (
        <Section key={group.key}>
          <GroupTitle>{t(group.title)}</GroupTitle>
          <Tools>
            {group.tools.map(tool => {
              const pressed =
                (tool.node && isNodeActive(tool.node)) ||
                (tool.mark && isMarkActive(tool.mark)) ||
                false

              const { command, isAllowed } = tool

              return (
                <ToolButton
                  active={pressed}
                  command={command}
                  isEnabled={
                    isAllowed
                      ? (current): boolean =>
                          command(current) && isAllowed(current)
                      : undefined
                  }
                  key={tool.key}
                  label={t(tool.label)}
                  title={t(tool.label)}
                />
              )
            })}
          </Tools>
        </Section>
      ))}
    </Groups>
  )

  return (
    <Menu aria-label="JATS tools" className={className}>
      <PaddedTabs
        activeKey={activeKey}
        // centered
        items={sections.map(({ key, title, groups, Icon, ActiveIcon }) => ({
          key,
          label: (
            <Tooltip mouseEnterDelay={1} placement="right" title={t(title)}>
              <TabIcon>
                {key === activeKey ? (
                  <ActiveIcon aria-hidden />
                ) : (
                  <Icon aria-hidden />
                )}
                <Hidden>{t(title)}</Hidden>
              </TabIcon>
            </Tooltip>
          ),
          children: renderGroups(groups),
        }))}
        onChange={setActiveKey}
        size="small"
      />
    </Menu>
  )
}

export default JatsSideMenu
