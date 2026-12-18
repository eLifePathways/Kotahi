import styled from 'styled-components'
import PropTypes from 'prop-types'
import { th, grid } from '@coko/client'

const ErrorBox = styled.div`
  background-color: ${th('colorFurniture')};
  border-radius: ${th('borderRadius')};
  color: #e33;
  font-size: 1.266rem;
  margin: ${grid(6)};
  padding: ${grid(4)} ${grid(6)};
`

const CommsErrorBanner = ({ error }) => {
  if (error) console.error('Comms error: ', error)
  return (
    <ErrorBox>Communications error! Please try refreshing the page.</ErrorBox>
  )
}

CommsErrorBanner.propTypes = {
  /** An error for logging to the console */
  error: PropTypes.any,
}

export default CommsErrorBanner
