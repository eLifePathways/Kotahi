import preview from '../../../.storybook/preview'
import FieldSettingsModal from '../../../app/components/component-formbuilder/src/components/FieldSettingsModal'

const selectField = (
  options: { id: string; label: string; value: string }[],
): Record<string, unknown> => ({
  id: '6a52c0b5-0806-4a63-98d1-697e647444b0',
  component: 'Select',
  name: 'fruit',
  title: 'Fruit',
  options,
})

const banana = {
  id: 'b30472ce-2b79-4233-9fc4-f8122c948c1c',
  label: 'Banana',
  value: 'banana',
}

const meta = preview.meta({
  component: FieldSettingsModal,
  args: {
    category: 'decision',
    isOpen: true,
    onClose: () => {},
    // eslint-disable-next-line no-console
    onSubmit: (element: unknown) => console.log('saved', element),
    reservedFieldNames: [],
  },
})

export const Select = meta.story({
  args: { field: selectField([banana]) },
})

// An internal name of spaces was trimmed to '' on save, which broke every
// later save of the form. Saving must show the incomplete option error.
export const SelectWithBlankInternalName = meta.story({
  args: {
    field: selectField([
      banana,
      { id: '781e4070-560a-423a-a4b5-63a2167885f0', label: 'ya', value: '  ' },
    ]),
  },
})
