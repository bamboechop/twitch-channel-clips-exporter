<script setup lang="ts">
import { ArrowUpRight, LogOut } from '@lucide/vue'
import {
  DialogRoot,
  DialogTrigger,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from 'reka-ui'
import { useApp } from '../app/context'
const { login, reset, busy, screen } = useApp()
function signOut() {
  const prompt = busy.value ? 'Stop this export and sign out?' : 'Sign out and clear this export?'
  if (screen.value !== 'review' || window.confirm(prompt)) reset()
}
</script>
<template>
  <header class="top">
    <div class="container">
      <div class="wordmark">
        <img src="/clapperboard.svg" alt="" width="35" height="35" />Channel Clips Exporter
      </div>
      <div class="welcome-links">
        <DialogRoot
          ><DialogTrigger class="plain">How it works</DialogTrigger
          ><DialogPortal
            ><DialogOverlay class="overlay" /><DialogContent class="help app"
              ><DialogTitle>How it works</DialogTitle
              ><DialogDescription
                >Sign in with Twitch, select a clip from your channel and review the available
                formats. Download one MP4, then choose the saved file to verify it on your
                device.</DialogDescription
              ><DialogClose>Close</DialogClose></DialogContent
            ></DialogPortal
          ></DialogRoot
        >
        <template v-if="login"
          ><b class="avatar" aria-hidden="true">{{ login.slice(0, 1).toUpperCase() }}</b
          ><strong>{{ login }}</strong
          ><button class="plain" aria-label="Sign out" @click="signOut">
            <LogOut /></button></template
        ><a
          v-else
          href="https://github.com/bamboechop/twitch-channel-clips-exporter"
          target="_blank"
          rel="noopener noreferrer"
          >GitHub <ArrowUpRight
        /></a>
      </div>
    </div>
  </header>
</template>
