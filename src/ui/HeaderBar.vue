<script setup lang="ts">
import { ArrowUpRight, LogOut, History } from '@lucide/vue'
import { ref } from 'vue'
import SideDrawer from './SideDrawer.vue'
import HelpTopics from '../app/HelpTopics.vue'
import PrivacyNotice from '../app/PrivacyNotice.vue'
import { useApp } from '../app/context'
const { login, ask, activity } = useApp()
const drawer = ref<'How it works' | 'Privacy'>()
</script>
<template>
  <header class="top" :class="{ 'signed-in': login }">
    <div class="container">
      <div class="wordmark">
        <img src="/clapperboard.svg" alt="" width="35" height="35" />Channel Clips Exporter
      </div>
      <div class="welcome-links">
        <button class="plain" aria-haspopup="dialog" @click="drawer = 'How it works'">
          How it works
        </button>
        <button class="plain" aria-haspopup="dialog" @click="drawer = 'Privacy'">Privacy</button>

        <template v-if="login"
          ><button
            class="plain"
            aria-haspopup="dialog"
            aria-label="Session activity"
            title="Session activity"
            @click="activity.open.value = true"
          >
            <History /></button
          ><span class="account-divider" aria-hidden="true"></span
          ><b class="avatar" aria-hidden="true">{{ login.slice(0, 1).toUpperCase() }}</b
          ><strong>{{ login }}</strong
          ><button class="plain" aria-label="Sign out" @click="ask('signout')">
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
  <SideDrawer v-if="drawer" :title="drawer" @close="drawer = undefined">
    <HelpTopics v-if="drawer === 'How it works'" />
    <PrivacyNotice v-else />
  </SideDrawer>
</template>
<style scoped>
.welcome-links {
  gap: 12px;
}
.welcome-links strong {
  max-width: 22vw;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 640px) {
  .top .container,
  .top .welcome-links {
    gap: 4px;
  }
  .top .welcome-links .plain {
    padding-inline: 4px;
  }
  .top .wordmark {
    white-space: normal;
    line-height: 1.15;
    font-size: 13px;
  }
}
@media (max-width: 420px) {
  .top .wordmark {
    max-width: 140px;
  }
}
.signed-in .welcome-links {
  gap: 10px;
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
@media (max-width: 365px) {
  .top.signed-in .wordmark img {
    display: none;
  }
  .top.signed-in .welcome-links {
    gap: 2px;
  }
}
</style>
