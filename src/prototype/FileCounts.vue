<script setup lang="ts">
import { Monitor, Smartphone } from '@lucide/vue'
import { qty, type Flow } from './exportDemo'
defineProps<{ f: Flow; pending?: boolean }>()
</script>
<template>
  <div class="file-counts">
    <div v-if="f.mode !== 1">
      <Monitor />Landscape <b :class="{ ghost: pending }">{{ pending ? '–' : f.wide }}</b>
    </div>
    <div v-if="f.mode !== 0">
      <Smartphone />Portrait <b :class="{ ghost: pending }">{{ pending ? '–' : f.tall }}</b>
    </div>
    <p v-if="pending && f.absent" aria-hidden="true"><i class="ghost" /></p>
    <p v-else-if="f.absent">
      {{ qty(f.absent, 'clip') }} {{ f.absent === 1 ? 'has' : 'have' }} no portrait version.
    </p>
  </div>
</template>
