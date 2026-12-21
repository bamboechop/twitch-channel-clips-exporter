<script setup lang="ts">
import mark from './clapperboard.svg'
const icon =
  document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement('link')
icon.rel = 'icon'
icon.href = mark
document.head.append(icon)
</script>
<template><img class="demo-mark" :src="mark" alt="" width="35" height="35" /></template>
