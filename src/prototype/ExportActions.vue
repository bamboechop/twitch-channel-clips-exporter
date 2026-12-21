<script setup lang="ts">
import { ArrowRight, Download, FolderCheck, Pause, Play, RotateCcw, Square } from '@lucide/vue'
import { qty, type Flow } from './exportDemo'
const { f } = defineProps<{ f: Flow }>()
function resume() {
  f.stopped = false
  f.paused = false
  f.notify('Continuing with unfinished files.')
}
function pause() {
  f.paused = !f.paused
  f.notify(f.paused ? 'Export paused. Keep this tab open.' : 'Export resumed.')
}
</script>

<template>
  <div class="export-actions">
    <button v-if="f.page === 1" class="primary" @click="f.go(2)">
      <Download />Download {{ qty(f.total) }}
    </button>
    <template v-else-if="f.page === 2">
      <button v-if="f.stopped" class="primary" @click="resume">
        <Play />Download {{ qty(f.batch.length - f.done) }} remaining
      </button>
      <template v-else>
        <button class="primary" @click="pause">
          <component :is="f.paused ? Play : Pause" />{{ f.paused ? 'Resume' : 'Pause' }}
        </button>
        <button @click="f.dialog = 'cancel'"><Square />Cancel</button>
      </template>
    </template>
    <button v-else-if="f.page === 3" class="primary" @click="f.verify">
      <FolderCheck />Verify folder
    </button>
    <button v-else-if="f.page === 4" class="primary" @click="f.go(2, true)">
      <RotateCcw />Retry {{ f.missing.length }} missing
    </button>
    <button v-else class="primary" @click="f.go(0)">Back to library<ArrowRight /></button>
  </div>
</template>
