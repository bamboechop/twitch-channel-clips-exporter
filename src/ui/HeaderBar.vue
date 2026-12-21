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
  <header class="top" :class="{ 'signed-in': login }">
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
                >Sign in with Twitch, select clips from your channel and review available formats.
                Download individual MP4s through your browser or choose a supported folder for
                automatic local verification.</DialogDescription
              ><DialogClose>Close</DialogClose></DialogContent
            ></DialogPortal
          ></DialogRoot
        >
        <template v-if="login"
          ><span class="account-divider" aria-hidden="true"></span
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
<style scoped>
.signed-in .welcome-links {
  gap: 10px;
}
.signed-in .wordmark {
  white-space: nowrap;
}
.signed-in .account-divider {
  width: 1px;
  height: 23px;
  background: var(--border);
  margin-inline: 5px 10px;
}
.signed-in .avatar {
  background: #392960;
  border: 1px solid #6b5398;
  color: #decfff;
}
.signed-in .welcome-links button:last-child {
  padding-inline: 0;
  min-width: 24px;
}
@media (max-width: 910px) {
  .signed-in .welcome-links :is(strong, .account-divider, .avatar) {
    display: none;
  }
}
@media (max-width: 640px) {
  .signed-in .wordmark {
    font-size: 12px;
    letter-spacing: -0.3px;
  }
  .signed-in .welcome-links {
    gap: 4px;
  }
  .signed-in .welcome-links .plain {
    padding-inline: 4px;
  }
}
</style>
