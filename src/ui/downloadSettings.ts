import { computed } from 'vue'
import { t } from '../i18n'
const settingsKey = /Firefox\//.test(navigator.userAgent)
  ? 'folder.firefox'
  : /Edg\//.test(navigator.userAgent)
    ? 'folder.edge'
    : /Chrome\//.test(navigator.userAgent)
      ? 'folder.chrome'
      : 'folder.other'
export const downloadSettings = computed(() => t(settingsKey))
