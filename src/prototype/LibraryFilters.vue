<script setup lang="ts">
import { facets, durations, type Library } from './library'
const { lib, group = 'all' } = defineProps<{ lib: Library; group?: string }>()
const f = lib.filters
const monthNames = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString('en', { month: 'long' }),
)
</script>
<template>
  <div class="filter-fields">
    <div v-if="group === 'all' || group === 'date'" class="facet">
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
    <template v-for="(title, key) in facets" :key="key">
      <fieldset
        class="facet"
        v-if="group === 'all' || group === key || (group === 'more' && key === 'language')"
      >
        <legend>{{ title }}</legend>
        <label v-for="item in lib.counts[key]" :key="item.label" class="facet-option">
          <input
            type="checkbox"
            v-model="f[key]"
            :value="item.label"
            :disabled="!item.count && !f[key].includes(item.label)"
          />
          {{ item.label }} <small>{{ item.count }}</small>
        </label>
      </fieldset>
    </template>
    <div class="facet" v-if="group === 'all' || group === 'more'">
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
