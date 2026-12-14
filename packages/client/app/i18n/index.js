import { merge, cloneDeep } from 'lodash'
import i18next from 'i18next'
import en from './en/translation'
import esLa from './es-la/translation'
import fr from './fr/translation'
import ru from './ru/translation'

const groupOverrides = {}
let globalOverride = {}

const baseTranslations = {
  en,
  'es-LA': esLa,
  fr,
  'ru-RU': ru,
}

/** Translation overrides can be supplied per group and/or globally (for all groups).
 * Group-specific overrides take precedence, where there are conflicts.
 */
const getTranslationOverrides = groupName => {
  const groupOverride = groupOverrides[groupName] ?? {}
  const combinedOverrides = merge(cloneDeep(globalOverride), groupOverride)
  if (Object.keys(combinedOverrides).length) return combinedOverrides
  return null
}

const getResources = (groupName, groupTranslationOverrides = {}) => {
  const { groupOverrides: groupVal, globalOverrides: globalVal } =
    groupTranslationOverrides

  if (groupVal?.translationOverrides) {
    groupOverrides[groupName] = groupVal.translationOverrides
  }

  if (globalVal?.translationOverrides) {
    globalOverride = globalVal.translationOverrides
  }

  const translationOverrides = getTranslationOverrides(groupName)
  if (!translationOverrides) return baseTranslations
  return merge(cloneDeep(baseTranslations), translationOverrides.resources)
}

/**
 * Format a date (and optionally its time) in the given locale's own style.
 * `lng` is the i18next language whose `common.dateAtTime` joins date and time.
 */
const makeFormatDate =
  (locale, lng = locale) =>
  (date, time = false, withSeconds = true) => {
    const newDate = typeof date === 'object' ? date : new Date(date)
    const dateStr = newDate.toLocaleDateString(locale)

    if (!time) return dateStr

    const timeStr = newDate.toLocaleTimeString(locale, {
      timeStyle: withSeconds ? 'medium' : 'short',
    })

    return i18next.t('common.dateAtTime', {
      lng,
      date: dateStr,
      time: timeStr,
      interpolation: { escapeValue: false },
    })
  }

const getLanguagesLabels = groupName => {
  const translationOverrides = getTranslationOverrides(groupName)

  return [
    {
      value: 'en',
      label: 'English',
      funcs: { formatDate: makeFormatDate('en-GB', 'en') },
    },
    {
      value: 'es-LA',
      label: 'Español Latinoamericano',
      funcs: { formatDate: makeFormatDate('es-LA') },
    },
    {
      value: 'fr',
      label: 'Français',
      funcs: { formatDate: makeFormatDate('fr') },
    },
    {
      value: 'ru-RU',
      label: 'Русский',
      monthAbbrevs: [
        'Янв',
        'Февр',
        'Март',
        'Апр',
        'Май',
        'Июнь',
        'Июль',
        'Авг',
        'Сент',
        'Окт',
        'Нояб',
        'Дек',
      ],
      dateFormat: 'dd.MM.yyyy',
      funcs: {
        formatDate: makeFormatDate('ru-RU'),
        convertTimestampToDateString: (date, month, pad) => {
          const day = date.getDate()
          const year = date.getFullYear()
          const hours = date.getHours()
          const minutes = date.getMinutes()
          return `${day} ${month} ${year} ${pad(hours)}:${minutes}`
        },
        convertTimestampToDateWithoutTimeString: (date, month) => {
          const day = date.getDate()
          const year = date.getFullYear()
          return `${day} ${month} ${year}`
        },
      },
    },
    ...(translationOverrides?.languagesLabels ?? []),
  ]
}

export { getResources, getLanguagesLabels }
