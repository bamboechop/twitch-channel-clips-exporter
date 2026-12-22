<script setup lang="ts">
import { t, locale } from '../i18n'
import { ArrowUpRight, LogOut, History, Globe } from '@lucide/vue'
import { ref } from 'vue'
import SideDrawer from './SideDrawer.vue'
import HelpTopics from '../app/HelpTopics.vue'
import PrivacyNotice from '../app/PrivacyNotice.vue'
import { useApp } from '../app/context'
const { login, ask, activity, changeLanguage } = useApp()
const drawer = ref<'help' | 'privacy'>()
function chooseLanguage(event: Event) {
  const language = (event.target as HTMLSelectElement).value
  if (language === 'de' || language === 'en') changeLanguage(language)
}
</script>
<template>
  <header class="top" :class="{ 'signed-in': login }">
    <div class="container">
      <div class="wordmark">
        <img src="/clapperboard.svg" alt="" width="35" height="35" />Channel Clips Exporter
      </div>
      <div class="welcome-links">
        <button class="plain" aria-haspopup="dialog" @click="drawer = 'help'">
          {{ t('common.help') }}
        </button>
        <button class="plain" aria-haspopup="dialog" @click="drawer = 'privacy'">
          {{ t('common.privacy') }}
        </button>

        <label class="language-switch">
          <Globe aria-hidden="true" />
          <select :aria-label="t('common.language')" :value="locale" @change="chooseLanguage">
            <option value="en" lang="en" aria-label="English">EN</option>
            <option value="de" lang="de" aria-label="Deutsch">DE</option>
          </select>
        </label>
        <template v-if="login"
          ><button
            class="plain"
            aria-haspopup="dialog"
            id="activity-trigger"
            :aria-label="t('common.activity')"
            :title="t('common.activity')"
            @click="activity.open.value = true"
          >
            <History /></button
          ><span class="account-divider" aria-hidden="true"></span
          ><b class="avatar" aria-hidden="true">{{ login.slice(0, 1).toUpperCase() }}</b
          ><strong>{{ login }}</strong
          ><button class="plain" :aria-label="t('common.signOut')" @click="ask('signout')">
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
  <SideDrawer
    v-if="drawer"
    :title="drawer === 'help' ? t('common.help') : t('common.privacy')"
    @close="drawer = undefined"
  >
    <HelpTopics v-if="drawer === 'help'" />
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
}
@media (max-width: 365px) {
  .top.signed-in .wordmark img {
    display: none;
  }
  .top.signed-in .welcome-links {
    gap: 2px;
  }
}
.language-switch {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--faint);
}
.language-switch select {
  background: #151519;
  border: 0;
  border-radius: 4px;
  padding: 4px 0;
}
@media (max-width: 760px) {
  .language-switch svg {
    display: none;
  }
}
@media (max-width: 520px) {
  .top .container {
    flex-wrap: wrap;
    height: auto;
    padding-block: 9px;
  }
  .top .wordmark {
    max-width: none;
    font-size: 15px;
  }
  .top .welcome-links,
  .top.signed-in .welcome-links {
    width: 100%;
    justify-content: space-between;
  }
  .top.signed-in .wordmark img {
    display: block;
  }
}
</style>
