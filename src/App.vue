<script setup lang="ts">
import { provideApp } from './app/context'
import HeaderBar from './ui/HeaderBar.vue'
import LandingPage from './ui/LandingPage.vue'
import IllustratedState from './ui/IllustratedState.vue'
import LibraryView from './library/LibraryView.vue'
import ReviewView from './export/ReviewView.vue'
const { screen, connect, cancelSignIn, reset, error, connection, expiring } = provideApp()
</script>
<template>
  <div class="app" :class="{ 'signed-out': screen === 'welcome' }">
    <HeaderBar />
    <p v-if="expiring" role="alert">
      Your session ends within five minutes. Active exports will stop and this tab’s progress will
      be cleared.
    </p>
    <p v-if="connection" role="status">{{ connection }}</p>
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
  </div>
</template>
