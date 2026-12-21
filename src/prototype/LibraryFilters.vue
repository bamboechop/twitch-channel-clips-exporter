<script setup lang="ts">
import { reactive, computed } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { facets, durations, type Library, type Facet } from './library'
const { lib } = defineProps<{ lib: Library }>()
const f = lib.filters
const expanded = reactive(new Set<Facet>())
const groups = computed(() =>
  (Object.keys(facets) as Facet[]).map((key) => {
    const options = lib.counts[key]
    // Keep checked options visible even if other filters change their rank.
    const top = options.filter((item, index) => index < 5 || f[key].includes(item.label))
    return {
      key,
      title: facets[key],
      items: expanded.has(key) ? options : top,
      hidden: options.length - top.length,
    }
  }),
)
const monthNames = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString('en', { month: 'long' }),
)
</script>
<template>
  <div class="filter-fields">
    <div class="facet">
      <label
        >Date range
        <select
          :value="f.date.split('-')[0]"
          @change="f.date = ($event.target as HTMLSelectElement).value"
        >
          <option value="">All time</option>
          <option v-for="y in lib.years" :key="y">{{ y }}</option>
          <option value="custom">Custom dates</option>
        </select>
      </label>
      <label v-if="f.date && f.date !== 'custom'"
        >Month
        <select :value="f.date" @change="f.date = ($event.target as HTMLSelectElement).value">
          <option :value="f.date.slice(0, 4)">All months</option>
          <option
            v-for="(month, i) in monthNames"
            :key="month"
            :value="f.date.slice(0, 4) + '-' + String(i + 1).padStart(2, '0')"
          >
            {{ month }}
          </option>
        </select>
      </label>
      <template v-if="f.date === 'custom'">
        <label>From<input type="date" v-model="f.from" :max="f.to" /></label>
        <label>Through<input type="date" v-model="f.to" :min="f.from" /></label>
        <small v-if="lib.badDates" role="alert"
          >Choose an end date on or after the start date.</small
        >
      </template>
    </div>
    <fieldset v-for="{ key, title, items, hidden } in groups" :key="key" class="facet">
      <legend>{{ title }}</legend>
      <label v-for="item in items" :key="item.label" class="facet-option">
        <input
          type="checkbox"
          v-model="f[key]"
          :value="item.label"
          :disabled="!item.count && !f[key].includes(item.label)"
        />
        {{ item.label }} <small>{{ item.count }}</small>
      </label>
      <button
        v-if="hidden || expanded.has(key)"
        class="plain facet-more"
        :aria-expanded="expanded.has(key)"
        @click="expanded.has(key) ? expanded.delete(key) : expanded.add(key)"
      >
        {{ expanded.has(key) ? 'Show less' : 'Show more (' + hidden + ')' }}
        <component :is="expanded.has(key) ? ChevronUp : ChevronDown" />
      </button>
    </fieldset>
    <div class="facet">
      <label
        >Minimum views<input
          type="number"
          min="0"
          placeholder="Any"
          :value="f.minimum"
          @input="
            f.minimum = String(Math.max(0, Number(($event.target as HTMLInputElement).value)) || '')
          "
      /></label>
      <label
        >Duration<select v-model="f.duration">
          <option v-for="(text, i) in durations" :value="i" :key="text">{{ text }}</option>
        </select></label
      >
      <label class="facet-option"
        ><input type="checkbox" v-model="f.featured" />Featured only</label
      >
    </div>
  </div>
</template>
