<script setup lang="ts">
import { ArrowRight, Download, FolderCheck, Pause, Play, RotateCcw, Square } from '@lucide/vue'
import { qty, type Flow } from './exportDemo'
defineProps<{ f: Flow }>()
</script>

<template>
  <div class="export-actions">
    <button v-if="f.page === 1" class="primary" @click="f.go(2)">
      <Download />Download {{ qty(f.total) }}
    </button>
    <template v-else-if="f.page === 2">
      <button class="primary" @click="f.paused = !f.paused">
        <component :is="f.paused ? Play : Pause" />{{ f.paused ? 'Resume' : 'Pause' }}
      </button>
      <button @click="f.go(f.retry ? 4 : 1)"><Square />Cancel</button>
    </template>
    <button v-else-if="f.page === 3" class="primary" @click="f.verify" :disabled="f.verifying">
      <FolderCheck />{{ f.verifying ? 'Checking…' : 'Verify folder' }}
    </button>
    <button v-else-if="f.page === 4" class="primary" @click="f.go(2, true)">
      <RotateCcw />Retry {{ f.missing.length }} missing
    </button>
    <button v-else class="primary" @click="f.go(0)">Back to library<ArrowRight /></button>
  </div>
</template>
