/* eslint-disable react/prop-types */

import { FullWaxField as WaxFullWaxField } from '../../../../../ui/wax'

const FullWaxField = ({ validationStatus, ...props }) => (
  <WaxFullWaxField invalid={validationStatus === 'error'} {...props} />
)

export default FullWaxField
