<script setup lang="ts">
import { t, localizeError } from './i18n'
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
      {{ t('common.expiring') }}
    </p>
    <p
      v-if="connection && review.view.value?.phase !== 'offline'"
      role="status"
      class="connection-note"
    >
      {{ localizeError(connection) }}
    </p>
    <LandingPage v-if="screen === 'welcome'" @connect="connect" /><IllustratedState
      v-else-if="screen === 'connecting'"
      kind="Loading"
      :title="t('common.signingIn')"
      :body="t('common.connecting')"
      ><button class="plain" @click="cancelSignIn">
        {{ t('common.cancel') }}
      </button></IllustratedState
    ><IllustratedState
      v-else-if="screen === 'auth-error'"
      kind="Error"
      :title="t('common.continueSignIn')"
      :body="localizeError(error)"
      ><button class="primary" @click="connect">{{ t('common.signIn') }}</button>
      <button class="plain" @click="reset">{{ t('common.back') }}</button></IllustratedState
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
