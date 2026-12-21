<script setup lang="ts">
import { ImageOff } from '@lucide/vue'
import { ref, watch } from 'vue'
import { clipDuration, type Clip } from './clips'

const props = defineProps<{ clip: Clip; eager?: boolean }>()
const failed = ref(false)
watch(
  () => props.clip.thumbnail_url,
  () => {
    failed.value = false
  },
)
</script>
<template>
  <span class="clip-scene">
    <img
      v-if="clip.thumbnail_url && !failed"
      :src="clip.thumbnail_url"
      alt=""
      draggable="false"
      width="96"
      height="54"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      @error="failed = true"
    />
    <ImageOff v-else class="thumbnail-missing" aria-hidden="true" />
    <small>{{ clipDuration(clip) }}</small>
  </span>
</template>
<style scoped>
.thumbnail-missing {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: var(--faint);
}
</style>
