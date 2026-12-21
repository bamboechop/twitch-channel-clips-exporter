<script setup lang="ts">
import { reactive, computed } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { facets, durations, visibleOptions, facetKeys, type Facet } from './filters'
import { useApp } from '../app/context'

const { filters: f, counts, years, badDates, setFilters, toggleFacet } = useApp().library
const expanded = reactive(new Set<Facet>())
const groups = computed(() =>
  facetKeys.map((key) => ({
    key,
    title: facets[key],
    ...visibleOptions(counts.value[key], f.value[key], expanded.has(key)),
  })),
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
          @change="setFilters({ date: ($event.target as HTMLSelectElement).value })"
        >
          <option value="">All time</option>
          <option v-for="y in years" :key="y">{{ y }}</option>
          <option value="custom">Custom dates</option>
        </select>
      </label>
      <label v-if="f.date && f.date !== 'custom'"
        >Month
        <select
          :value="f.date"
          @change="setFilters({ date: ($event.target as HTMLSelectElement).value })"
        >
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
        <label
          >From<input
            type="date"
            :aria-invalid="badDates"
            :aria-describedby="badDates ? 'date-error' : undefined"
            :value="f.from"
            @input="setFilters({ from: ($event.target as HTMLInputElement).value })"
            :max="f.to"
        /></label>
        <label
          >Through<input
            type="date"
            :aria-invalid="badDates"
            :aria-describedby="badDates ? 'date-error' : undefined"
            :value="f.to"
            @input="setFilters({ to: ($event.target as HTMLInputElement).value })"
            :min="f.from"
        /></label>
        <small id="date-error" v-if="badDates" role="alert"
          >Choose an end date on or after the start date.</small
        >
      </template>
    </div>
    <fieldset v-for="{ key, title, items, hidden } in groups" :key="key" class="facet">
      <legend>{{ title }}</legend>
      <label v-for="item in items" :key="item.id" class="facet-option">
        <input
          type="checkbox"
          :checked="f[key].includes(item.id)"
          @change="toggleFacet(key, item.id)"
          :value="item.id"
          :disabled="!item.count && !f[key].includes(item.id)"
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
            setFilters({
              minimum: String(Math.max(0, Number(($event.target as HTMLInputElement).value)) || ''),
            })
          "
      /></label>
      <label
        >Duration<select
          :value="f.duration"
          @change="setFilters({ duration: Number(($event.target as HTMLSelectElement).value) })"
        >
          <option v-for="(text, i) in durations" :value="i" :key="text">{{ text }}</option>
        </select></label
      >
      <label class="facet-option"
        ><input
          type="checkbox"
          :checked="f.featured"
          @change="setFilters({ featured: ($event.target as HTMLInputElement).checked })"
        />Featured only</label
      >
    </div>
  </div>
</template>
