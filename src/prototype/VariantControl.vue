<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { approaches } from './finishing'
const index = defineModel<number>({ required: true })
</script>
<template>
  <div class="compare-variants">
    <button aria-label="Previous variant" @click="index = (index + 2) % 3"><ChevronLeft /></button>
    <b>{{ 'ABC'[index] }} · {{ approaches[index] }}</b>
    <button aria-label="Next variant" @click="index = (index + 1) % 3"><ChevronRight /></button>
  </div>
</template>
