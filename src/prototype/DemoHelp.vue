<script setup lang="ts">
import { computed, ref } from 'vue'
import { Search } from '@lucide/vue'
import { browserPath } from './finishing'
defineProps<{ topic: number }>()
const search = ref('')
const topics = [
  {
    question: 'Why does Twitch ask to manage clips?',
    body: 'Sign in as the channel owner. Twitch groups downloads and clip creation under one permission. This tool only reads your clips and requests downloads.',
  },
  {
    question: 'Which clips and formats can I export?',
    body: 'Filter clips made on your channel by anyone. Select a page or all matches. Review confirms which landscape and portrait videos are available.',
  },
  {
    question: 'Where do the files go?',
    body: 'Each video is a separate MP4. Use an empty subfolder and allow multiple downloads. Keep this tab open until they finish.',
  },
  {
    question: 'What happens if I miss a file?',
    body: 'After downloads finish, select the folder to verify your files locally. Nothing is uploaded. You can retry just the missing files.',
  },
  {
    question: 'How do I change the download folder?',
    body:
      browserPath +
      '. Remember the old folder, select an empty one and turn off individual prompts. Restore your settings when finished.',
  },
  {
    question: 'What stays on my device?',
    body: 'Your videos stay on your device. Your selection and progress last only in this tab. Closing it ends the session.',
  },
]
const results = computed(() =>
  topics.filter((t) =>
    (t.question + ' ' + t.body).toLowerCase().includes(search.value.trim().toLowerCase()),
  ),
)
</script>
<template>
  <div class="topic-guide">
    <label class="find"
      ><Search /><input
        type="search"
        v-model="search"
        aria-label="Search help"
        placeholder="Search help"
    /></label>
    <h3>{{ search ? 'Search results' : 'Suggested for this step' }}</h3>
    <details
      v-for="item in results"
      :key="item.question"
      :open="item === topics[topic] || !!search"
    >
      <summary>{{ item.question }}</summary>
      <p>{{ item.body }}</p>
    </details>
    <p v-if="!results.length">
      No matching topics. <button class="plain" @click="search = ''">Show all topics</button>
    </p>
  </div>
  <p class="demo-only">Prototype only · Sign-in, downloads and folder checks are simulated.</p>
</template>
