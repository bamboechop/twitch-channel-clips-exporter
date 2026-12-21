<script setup lang="ts">
import { watch } from 'vue'
import SessionActivity from './app/SessionActivity.vue'
import { provideApp } from './app/context'
import ExportConfirmation from './app/ExportConfirmation.vue'
import HeaderBar from './ui/HeaderBar.vue'
import LandingPage from './ui/LandingPage.vue'
import IllustratedState from './ui/IllustratedState.vue'
import LibraryView from './library/LibraryView.vue'
import ReviewView from './export/ReviewView.vue'
const { screen, review, connect, cancelSignIn, reset, confirmation, error, connection, expiring } =
  provideApp()
watch(
  screen,
  (next, previous) => {
    if (
      next === 'review' ||
      (previous === 'review' && next === 'library') ||
      document.querySelector('dialog[open]')
    )
      return
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading) {
      heading.tabIndex = -1
      heading.focus()
    }
  },
  { flush: 'post' },
)
</script>
<template>
  <div class="app" :class="{ 'signed-out': screen === 'welcome' }">
    <HeaderBar /><ExportConfirmation v-if="confirmation" />
    <p v-if="expiring" role="alert">
      Your session ends within five minutes. Active exports will stop and this tab’s progress will
      be cleared.
    </p>
    <p
      v-if="connection && review.view.value?.phase !== 'offline'"
      role="status"
      class="connection-note"
    >
      {{ connection }}
    </p>
    <LandingPage v-if="screen === 'welcome'" @connect="connect" /><IllustratedState
      v-else-if="screen === 'connecting'"
      kind="Loading"
      title="Signing in with Twitch"
      body="Connecting your channel to this tab…"
      ><button class="plain" @click="cancelSignIn">Cancel</button></IllustratedState
    ><IllustratedState
      v-else-if="screen === 'auth-error'"
      kind="Error"
      title="Sign in to continue"
      :body="error"
      ><button class="primary" @click="connect">Sign in with Twitch</button>
      <button class="plain" @click="reset">Back to start</button></IllustratedState
    ><template v-else>
      <LibraryView v-show="screen === 'library'" />
      <ReviewView v-if="screen === 'review'" />
    </template>
    <SessionActivity v-if="screen === 'review' || screen === 'library'" />
  </div>
</template>
<style scoped>
.connection-note {
  color: var(--amber);
  margin: 12px auto;
  text-align: center;
  width: 94%;
}
</style>
