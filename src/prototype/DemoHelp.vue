<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  FolderOpen,
  Layers,
  ListChecks,
  Search,
} from '@lucide/vue'
import { browserPath } from './finishing'
import { clips } from './fixtures'
import Scene from './Scene.vue'
import type { Flow } from './exportDemo'
const { f, topic } = defineProps<{ f: Flow; topic: number }>()
const emit = defineEmits<{ close: [] }>()
const step = ref(0)
const search = ref('')
const guide = [
  {
    icon: ShieldCheck,
    heading: 'Connect your channel',
    question: 'Why does Twitch ask to manage clips?',
    body: 'Sign in as the channel owner. Twitch groups downloads and clip creation under one permission. This tool only reads your clips and requests downloads.',
  },
  {
    icon: Layers,
    heading: 'Choose your clips',
    question: 'Which clips and formats can I export?',
    body: 'Filter clips made on your channel by anyone. Select a page or all matches. Review confirms which landscape and portrait videos are available.',
  },
  {
    icon: FolderOpen,
    heading: 'Save the videos',
    question: 'Where do the files go?',
    body: 'Each video is a separate MP4. Use an empty subfolder and allow multiple downloads. Keep this tab open until they finish.',
  },
  {
    icon: ListChecks,
    heading: 'Check your folder',
    question: 'What happens if I miss a file?',
    body: 'After downloads finish, select the folder to verify your files locally. Nothing is uploaded. You can retry just the missing files.',
  },
]
const topics = [
  ...guide,
  {
    icon: FolderOpen,
    question: 'How do I change the download folder?',
    body:
      browserPath +
      '. Remember the old folder, select an empty one and turn off individual prompts. Restore your settings when finished.',
  },
  {
    icon: ShieldCheck,
    question: 'What stays on my device?',
    body: 'Your videos stay on your device. Your selection and progress last only in this tab. Closing it ends the session.',
  },
]
const results = computed(() =>
  topics.filter((t) =>
    (t.question + ' ' + t.body).toLowerCase().includes(search.value.trim().toLowerCase()),
  ),
)
const current = computed(() => guide[step.value])
</script>
<template>
  <div v-if="f.variant === 0" class="quick-guide">
    <article v-for="item in guide" :key="item.heading">
      <i><component :is="item.icon" /></i>
      <div>
        <h3>{{ item.heading }}</h3>
        <p>{{ item.body }}</p>
      </div>
    </article>
  </div>
  <div v-else-if="f.variant === 1" class="walk-guide">
    <div class="walk-art">
      <Scene :clip="clips[[1, 0, 4, 2][step]]" />
      <span><component :is="current.icon" /></span>
    </div>
    <div aria-live="polite">
      <small>Step {{ step + 1 }} of 4</small>
      <h3>{{ current.heading }}</h3>
      <p>{{ current.body }}</p>
    </div>
    <footer>
      <button class="plain" :disabled="step === 0" @click="step--"><ArrowLeft />Back</button>
      <div>
        <button
          v-for="(item, i) in guide"
          :key="i"
          :aria-label="item.heading"
          :aria-pressed="i === step"
          @click="step = i"
        />
      </div>
      <button class="primary" @click="step === 3 ? emit('close') : step++">
        {{ step === 3 ? 'Done' : 'Next' }}<ArrowRight />
      </button>
    </footer>
  </div>
  <div v-else class="topic-guide">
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
