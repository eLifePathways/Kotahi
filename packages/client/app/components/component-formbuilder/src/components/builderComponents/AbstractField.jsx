/* eslint-disable react/prop-types */

import { SimpleWaxEditor } from '../../../../../ui/wax'

const AbstractInput = ({ validationStatus, ...props }) => (
  <SimpleWaxEditor invalid={validationStatus === 'error'} {...props} />
)

export default AbstractInput
