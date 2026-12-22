<script setup lang="ts">
import { t } from '../i18n'
import { ref } from 'vue'
import { ChevronDown, ShieldCheck } from '@lucide/vue'

import WelcomeFan from './WelcomeFan.vue'
defineEmits<{ connect: [] }>()
const expanded = ref(false)
</script>
<template>
  <main class="landing">
    <div class="welcome-simple">
      <div class="welcome-fan"><WelcomeFan /></div>
      <i18n-t keypath="common.headline" tag="h1" scope="global"
        ><template #clips
          ><em>{{ t('common.headlineClips') }}</em></template
        ></i18n-t
      >
      <p>
        {{ t('common.intro') }}
      </p>
      <div class="connect-area">
        <button class="primary twitch-connect" @click="$emit('connect')">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
            <path
              fill-rule="evenodd"
              d="M5 1 1.5 4.5V20H7v3l3-3h4.5l8-8V1zm1.5 1.6H21v8.7l-4 4h-4L9.5 19v-3.7h-3z"
            />
            <path d="M11 5.5h1.7v5H11zm5 0h1.7v5H16z" />
          </svg>
          {{ t('common.signIn') }}
        </button>
        <button
          class="plain permission-toggle"
          :aria-expanded="expanded"
          aria-controls="permission-info"
          @click="expanded = !expanded"
        >
          <ShieldCheck />{{ t('common.permission') }}<ChevronDown />
        </button>
        <p v-show="expanded" id="permission-info">
          {{ t('common.permissionDetail') }}
        </p>
      </div>
    </div>
    <footer>
      <span>{{ t('common.independent') }}</span>
      <span>{{ t('common.local') }}</span>
    </footer>
  </main>
</template>
