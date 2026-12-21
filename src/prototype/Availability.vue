<script setup lang="ts">
import { qty, type Flow } from './exportDemo'
defineProps<{ f: Flow; pending: boolean }>()
</script>
<template>
  <div class="availability">
    <i v-if="pending" class="ghost" />
    <p v-else-if="!f.selection.length">Select clips to review your export.</p>
    <template v-else>
      <strong>Up to {{ qty(f.selection.length * (f.mode === 2 ? 2 : 1)) }}</strong>
      <p>
        {{
          f.mode === 0
            ? 'We’ll confirm availability at review.'
            : 'Some clips have no portrait version. Review shows the exact count.'
        }}
      </p>
    </template>
  </div>
</template>
