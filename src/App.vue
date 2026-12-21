<script setup lang="ts">
import { provideApp } from './app/context'
import HeaderBar from './ui/HeaderBar.vue'
import LandingPage from './ui/LandingPage.vue'
import IllustratedState from './ui/IllustratedState.vue'
import LibraryView from './library/LibraryView.vue'
import ReviewView from './export/ReviewView.vue'
const { screen, connect, cancelSignIn, reset, error, expiring } = provideApp()
</script>
<template>
  <div class="app" :class="{ 'signed-out': screen === 'welcome' }">
    <HeaderBar />
    <p v-if="expiring" role="alert">
      Your session ends within five minutes. Finish verifying your file before signing in again.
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
    ><LibraryView v-else-if="screen === 'library'" /><ReviewView v-else />
  </div>
</template>
