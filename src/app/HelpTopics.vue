<script setup lang="ts">
import { t } from '../i18n'
import { computed, ref } from 'vue'
import { Search } from '@lucide/vue'
import { downloadSettings } from '../ui/downloadSettings'
import { useApp } from './context'

const { screen, review } = useApp()
// Keep the open answer stable if the export advances while someone is reading.
const suggested =
  screen.value === 'library'
    ? 'library'
    : screen.value !== 'review'
      ? 'login'
      : ((
          {
            results: 'verify',
            verify: 'verify',
            offline: 'offline',
            blocked: 'folder',
            canceled: 'pause',
            paused: 'pause',
          } as Record<string, string>
        )[review.view.value.phase] ?? 'destination')
const topics = [
  'login',
  'library',
  'select',
  'destination',
  'settings',
  'folder',
  'names',
  'pause',
  'offline',
  'verify',
  'privacy',
]
  .map((id) => [
    id,
    t('help.' + id + 'Question'),
    t('help.' + id + 'Answer', { path: downloadSettings.value }),
  ])
  .sort(([a], [b]) => Number(b === suggested) - Number(a === suggested))
const search = ref('')
const input = ref<HTMLInputElement>()
const query = computed(() => search.value.trim().toLowerCase())
const results = computed(() =>
  topics.filter(([, question, answer]) =>
    (question + ' ' + answer).toLowerCase().includes(query.value),
  ),
)
function resetSearch() {
  search.value = ''
  input.value?.focus()
}
</script>
<template>
  <div class="topic-guide">
    <label class="find"
      ><Search /><input
        ref="input"
        type="search"
        autofocus
        v-model="search"
        :aria-label="t('help.search')"
        :placeholder="t('help.search')"
    /></label>
    <h3 aria-live="polite">
      {{
        query
          ? results.length
            ? t('help.results', { n: results.length })
            : t('help.empty')
          : t('help.suggestion')
      }}
    </h3>
    <details
      v-for="[id, question, answer] in results"
      :key="id + Boolean(query)"
      :open="id === suggested || !!query"
    >
      <summary>{{ question }}</summary>
      <p>{{ answer }}</p>
    </details>
    <button v-if="!results.length" class="plain" @click="resetSearch">{{ t('help.all') }}</button>
  </div>
</template>
