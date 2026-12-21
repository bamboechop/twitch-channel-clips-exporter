export const downloadSettings = /Firefox\//.test(navigator.userAgent)
  ? 'Firefox Settings › General › Files and Applications › Downloads'
  : /Edg\//.test(navigator.userAgent)
    ? 'Edge Settings › Downloads'
    : /Chrome\//.test(navigator.userAgent)
      ? 'Chrome Settings › Downloads'
      : 'your browser’s download settings'
