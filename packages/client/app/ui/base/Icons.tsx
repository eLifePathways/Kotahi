import { type AriaAttributes, type ReactNode } from 'react'
import styled from 'styled-components'

export {
  ArrowLeftOutlined as ArrowLeft,
  ArrowRightOutlined as ArrowRight,
  ArrowUpOutlined as ArrowUp,
  BarChartOutlined as Report,
  BoldOutlined as Bold,
  BookOutlined as Reference,
  CheckCircleOutlined as CheckCircle,
  CheckOutlined as Check,
  ClearOutlined as Broom,
  CloseOutlined as Close,
  CodeOutlined as Code,
  CommentOutlined as Comment,
  ControlOutlined as Settings,
  CopyOutlined as Copy,
  DeleteColumnOutlined as DeleteColumn,
  DeleteOutlined as Delete,
  DeleteRowOutlined as DeleteRow,
  DownOutlined as ChevronDown,
  EditOutlined as Edit,
  EllipsisOutlined as More,
  EyeInvisibleOutlined as EyeInvisible,
  EyeOutlined as Eye,
  FileTextOutlined as File,
  FilterFilled as Filter,
  FormOutlined as Form,
  FullscreenExitOutlined as ExitFullScreen,
  FullscreenOutlined as FullScreen,
  HomeOutlined as Home,
  InfoCircleOutlined as Info,
  InsertRowAboveOutlined as AddRowAbove,
  InsertRowBelowOutlined as AddRowBelow,
  InsertRowLeftOutlined as AddColumnBefore,
  InsertRowRightOutlined as AddColumnAfter,
  ItalicOutlined as Italic,
  LeftOutlined as ChevronLeft,
  LinkOutlined as Link,
  LoadingOutlined as Loading,
  MenuFoldOutlined as Outdent,
  MergeCellsOutlined as MergeCells,
  MessageOutlined as Chat,
  OrderedListOutlined as OrderedList,
  PictureOutlined as Image,
  PlusOutlined as Plus,
  QuestionCircleOutlined as Help,
  ReadOutlined as Book,
  RedoOutlined as Redo,
  RightOutlined as ChevronRight,
  RobotOutlined as Ai,
  SearchOutlined as Search,
  SendOutlined as Send,
  SplitCellsOutlined as SplitCell,
  StrikethroughOutlined as Strikethrough,
  SwapOutlined as Swap,
  TableOutlined as Table,
  UnderlineOutlined as Underline,
  UndoOutlined as Undo,
  UnorderedListOutlined as BulletList,
  UnorderedListOutlined as Tasks,
  UpOutlined as ChevronUp,
  UploadOutlined as Upload,
  UserOutlined as User,
  VerticalAlignTopOutlined as ExpandMenu,
  WarningOutlined as Warning,
} from '@ant-design/icons'

type IconProps = {
  className?: string
  'aria-hidden'?: AriaAttributes['aria-hidden']
}

const IconWrapper = styled.span`
  line-height: 0;
  display: inline-flex;
  vertical-align: middle;
`

export const Coar = ({
  className,
  'aria-hidden': ariaHidden,
}: IconProps): ReactNode => {
  return (
    <IconWrapper
      aria-hidden={ariaHidden}
      aria-label="coar notify"
      className={className}
      role="img"
    >
      <svg height="1em" viewBox="0 0 21 21" width="1em">
        <path
          clipRule="evenodd"
          d="M14.8334 1.48492C18.1727 1.55797 19.6727 3.19804 19.3334 6.40514C18.0017 8.62002 16.1684 9.16669 13.8334 8.04521C11.4017 5.46551 11.735 3.27877 14.8334 1.48492Z"
          fill="currentColor"
          fillRule="evenodd"
          stroke="none"
        />
        <path
          clipRule="evenodd"
          d="M1.16663 6.73315C2.49996 6.73315 3.83329 6.73315 5.16663 6.73315C5.09363 7.11857 5.20473 7.44659 5.49996 7.7172C7.26209 6.69953 9.15096 6.48085 11.1666 7.06117C11.7223 8.2639 12.611 9.13858 13.8333 9.68528C14.166 12.739 14.2773 15.8004 14.1666 18.8697C12.7223 18.8697 11.2776 18.8697 9.83329 18.8697C9.88863 16.2433 9.83329 13.6192 9.66663 10.9973C8.24379 10.0516 6.91046 10.161 5.66663 11.3254C5.50006 13.8376 5.44449 16.3525 5.49996 18.8697C4.05553 18.8697 2.61106 18.8697 1.16663 18.8697C1.16663 14.8243 1.16663 10.7787 1.16663 6.73315Z"
          fill="currentColor"
          fillRule="evenodd"
          stroke="none"
        />
      </svg>
    </IconWrapper>
  )
}

export const SemanticScholar = ({
  className,
  'aria-hidden': ariaHidden,
}: IconProps): ReactNode => {
  return (
    <IconWrapper
      aria-hidden={ariaHidden}
      aria-label="semantic scholar"
      className={className}
      role="img"
    >
      <svg height="1em" viewBox="0 0 80 60" width="1em">
        <path
          clipRule="evenodd"
          d="M83.2 18.3c-2.9 1.8-5 2.9-7.4 4.3-14.4 8.7-28.3 18.4-39 31.1L31.6 60 15.8 34.8c3.5 2.8 12.4 10.7 16 12.5l11.6-8.8c8.1-5.7 31-18.1 39.8-20.2z"
          fill="currentColor"
          fillRule="evenodd"
        />
        <path
          d="M23.2 37.1c.4.3.7.6 1.1.9-3.1-8.7-8.6-17.4-16.4-24.9H0c10 7.2 17.8 15.6 23.2 24z"
          fill="currentColor"
        />
        <path
          d="M25.8 39.4c.3.3.7.5 1 .8-.5-11.8-4.9-23.9-13.3-34.3H6c10.7 9.9 17.3 21.9 19.8 33.5z"
          fill="currentColor"
        />
        <path
          d="M27.9 41.1c1.2 1 2.4 1.9 3.4 2.6 2.6-12.7.4-26.4-6.5-38.3 11.7-.2 23.4-.3 35-.5 2.6 5.8 4.1 12 4.5 18.4 1-.5 2-1 3.1-1.5-.5-6.6-2.3-13.6-5.8-21.8H13.7c10.4 12.3 15.1 27.2 14.2 41.1z"
          fill="currentColor"
        />
      </svg>
    </IconWrapper>
  )
}

// https://www.svgrepo.com/svg/347817/pulse
export const Activity = ({
  className,
  'aria-hidden': ariaHidden,
}: IconProps): ReactNode => {
  return (
    <IconWrapper
      aria-hidden={ariaHidden}
      aria-label="activity"
      className={className}
      role="img"
    >
      <svg height="1em" viewBox="0 0 24 24" width="1em">
        <path
          d="M9.002 2.5a.75.75 0 01.691.464l6.302 15.305 2.56-6.301a.75.75 0 01.695-.468h4a.75.75 0 010 1.5h-3.495l-3.06 7.532a.75.75 0 01-1.389.004L8.997 5.21l-3.054 7.329A.75.75 0 015.25 13H.75a.75.75 0 010-1.5h4l3.558-8.538a.75.75 0 01.694-.462z"
          fill="currentColor"
          fillRule="evenodd"
        />
      </svg>
    </IconWrapper>
  )
}
