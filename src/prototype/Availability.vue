<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { LoaderCircle, ListChecks } from '@lucide/vue'
import { qty, type Flow } from './exportDemo'
import FileCounts from './FileCounts.vue'
const { f, pending } = defineProps<{ f: Flow; pending: boolean }>()
const check = ref<'idle' | 'busy' | 'ready'>('idle')
let timer: number
function inspect() {
  check.value = 'busy'
  timer = window.setTimeout(() => (check.value = 'ready'), 850)
}
watch(
  () => [f.selection, f.mode],
  () => {
    clearTimeout(timer)
    check.value = 'idle'
  },
)
onUnmounted(() => clearTimeout(timer))
</script>
<template>
  <div class="availability">
    <i v-if="pending" class="ghost" />
    <p v-else-if="!f.selection.length">Select clips to review your export.</p>
    <p v-else-if="f.variant === 0">
      We’ll check {{ f.mode === 2 ? 'both formats' : 'availability' }} and confirm the file count at
      review.
    </p>
    <template v-else-if="f.variant === 1">
      <strong>Up to {{ qty(f.selection.length * (f.mode === 2 ? 2 : 1)) }}</strong>
      <p>
        {{
          f.mode === 0
            ? 'We’ll confirm availability at review.'
            : 'Some clips have no portrait version. Review shows the exact count.'
        }}
      </p>
    </template>
    <template v-else>
      <FileCounts v-if="check === 'ready'" :f="f" />
      <button v-else class="plain" @click="inspect" :disabled="check === 'busy'">
        <LoaderCircle v-if="check === 'busy'" class="spin" /><ListChecks v-else />{{
          check === 'busy' ? 'Checking formats…' : 'Check available formats'
        }}
      </button>
      <p v-if="check === 'idle'">Or check automatically at review.</p>
    </template>
  </div>
</template>
