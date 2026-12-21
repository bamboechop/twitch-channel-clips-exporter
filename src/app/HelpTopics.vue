<script setup lang="ts">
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
  [
    'login',
    'Why does Twitch ask to manage clips?',
    'Twitch bundles downloads and creating clips from past broadcasts under channel:manage:clips. Sign in as the channel owner. This tool only reads channel data and requests downloads.',
  ],
  [
    'library',
    'Which clips and formats can I export?',
    'Choose clips from your own channel, including clips made by viewers. Only save content you have the right to keep. Library file counts are estimates. Review checks which landscape and portrait versions Twitch actually offers.',
  ],
  [
    'select',
    'How do I select across pages and filters?',
    'This page selects the visible page. Select all matching includes other pages. Changing filters keeps hidden selections. Use Selected only and clear other filters to see them all.',
  ],
  [
    'destination',
    'Where do the files go?',
    'Each video is a separate MP4. Sent to browser means your browser took over. Check its downloads list for blocked or unfinished files. If you see Choose folder, you can save directly instead. Saved means the write finished. Direct saves are checked automatically.',
  ],
  [
    'settings',
    'How do I change the download folder?',
    'Open ' +
      downloadSettings +
      '. Note your current settings. Choose an empty subfolder and turn off individual save prompts. Allow multiple downloads if asked. After they finish, restore your folder, prompts and site permissions.',
  ],
  [
    'folder',
    'Why can’t I save to this folder?',
    'Your browser may protect Desktop and other folders. Choose a dedicated subfolder before starting. If writes stop, free up space or restore access to the original folder, check access, then continue.',
  ],
  [
    'names',
    'What if filenames collide?',
    'Direct saves add a number to keep existing files. Avoid other writers in the folder. For browser downloads the browser resolves conflicts on disk.',
  ],
  [
    'pause',
    'Can I pause or cancel?',
    'Pause lets the current file finish. Cancel stops what it can. Browser downloads may continue. Resume or download remaining files in this tab to skip completed transfers. Leaving the export discards its progress.',
  ],
  [
    'offline',
    'What if I go offline?',
    'Keep the tab open. A running export can continue automatically after the connection, session and destination are checked. Pause or cancel to keep it stopped.',
  ],
  [
    'verify',
    'How do I verify files and retry missing downloads?',
    'After browser downloads finish, confirm and choose Verify folder. The app compares size and content locally, even for renamed files. Verified means a match. If files are missing or mismatched, check the folder first. Retry just those files or failed transfers. Retry unresolved format checks separately.',
  ],
  [
    'privacy',
    'How long does my session last?',
    'Up to 24 hours. Reloading, closing the tab or signing out clears your selection, activity and progress. Saved videos and preferences remain. Open Privacy for details.',
  ],
].sort(([a], [b]) => Number(b === suggested) - Number(a === suggested))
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
        aria-label="Search help"
        placeholder="Search help"
    /></label>
    <h3 aria-live="polite">
      {{
        query
          ? results.length
            ? 'Search results (' + results.length + ')'
            : 'No matching topics'
          : 'Suggested for this step'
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
    <button v-if="!results.length" class="plain" @click="resetSearch">Show all topics</button>
  </div>
</template>
