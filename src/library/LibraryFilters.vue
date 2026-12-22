<script setup lang="ts">
import { t, number, region } from '../i18n'
import { reactive, computed } from 'vue'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { facets, durations, visibleOptions, facetKeys, type Facet } from './filters'
import { useApp } from '../app/context'

const { filters: f, counts, years, badDates, setFilters, toggleFacet } = useApp().library
const expanded = reactive(new Set<Facet>())
const groups = computed(() =>
  facetKeys.map((key) => ({
    key,
    title: t(facets[key]),
    ...visibleOptions(counts.value[key], f.value[key], expanded.has(key)),
  })),
)
const monthNames = computed(() =>
  Array.from({ length: 12 }, (_, i) =>
    new Date(2026, i, 1).toLocaleString(region.value, { month: 'long' }),
  ),
)
</script>
<template>
  <div class="filter-fields">
    <div class="facet">
      <label
        >{{ t('library.range') }}
        <select
          :value="f.date.split('-')[0]"
          @change="setFilters({ date: ($event.target as HTMLSelectElement).value })"
        >
          <option value="">{{ t('library.allTime') }}</option>
          <option v-for="y in years" :key="y">{{ y }}</option>
          <option value="custom">{{ t('library.custom') }}</option>
        </select>
      </label>
      <label v-if="f.date && f.date !== 'custom'"
        >{{ t('library.month') }}
        <select
          :value="f.date"
          @change="setFilters({ date: ($event.target as HTMLSelectElement).value })"
        >
          <option :value="f.date.slice(0, 4)">{{ t('library.months') }}</option>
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
          >{{ t('library.from')
          }}<input
            type="date"
            :aria-invalid="badDates"
            :aria-describedby="badDates ? 'date-error' : undefined"
            :value="f.from"
            @input="setFilters({ from: ($event.target as HTMLInputElement).value })"
            :max="f.to"
        /></label>
        <label
          >{{ t('library.through')
          }}<input
            type="date"
            :aria-invalid="badDates"
            :aria-describedby="badDates ? 'date-error' : undefined"
            :value="f.to"
            @input="setFilters({ to: ($event.target as HTMLInputElement).value })"
            :min="f.from"
        /></label>
        <small id="date-error" v-if="badDates" role="alert">{{ t('library.datesError') }}</small>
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
        {{ item.label }} <small>{{ number(item.count) }}</small>
      </label>
      <button
        v-if="hidden || expanded.has(key)"
        class="plain facet-more"
        :aria-expanded="expanded.has(key)"
        @click="expanded.has(key) ? expanded.delete(key) : expanded.add(key)"
      >
        {{ expanded.has(key) ? t('library.less') : t('library.more', { n: number(hidden) }) }}
        <component :is="expanded.has(key) ? ChevronUp : ChevronDown" />
      </button>
    </fieldset>
    <div class="facet">
      <label
        >{{ t('library.views')
        }}<input
          type="number"
          min="0"
          :placeholder="t('library.any')"
          :value="f.minimum"
          @input="
            setFilters({
              minimum: String(Math.max(0, Number(($event.target as HTMLInputElement).value)) || ''),
            })
          "
      /></label>
      <label
        >{{ t('library.duration')
        }}<select
          :value="f.duration"
          @change="setFilters({ duration: Number(($event.target as HTMLSelectElement).value) })"
        >
          <option v-for="(text, i) in durations" :value="i" :key="text">{{ t(text) }}</option>
        </select></label
      >
      <label class="facet-option"
        ><input
          type="checkbox"
          :checked="f.featured"
          @change="setFilters({ featured: ($event.target as HTMLInputElement).checked })"
        />{{ t('library.featured') }}</label
      >
    </div>
  </div>
</template>
