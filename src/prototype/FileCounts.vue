<script setup lang="ts">
import { Monitor, Smartphone } from '@lucide/vue'
import { qty, type Flow } from './exportDemo'
defineProps<{ f: Flow }>()
</script>
<template>
  <div class="file-counts">
    <div v-if="f.mode !== 1">
      <Monitor />Landscape <b>{{ f.wide }}</b>
    </div>
    <div v-if="f.mode !== 0">
      <Smartphone />Portrait <b>{{ f.tall }}</b>
    </div>
    <p v-if="f.absent">
      {{ qty(f.absent, 'clip') }} {{ f.absent === 1 ? 'has' : 'have' }} no portrait version.
    </p>
  </div>
</template>
