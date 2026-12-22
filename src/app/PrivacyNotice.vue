<script setup lang="ts">
import { t } from '../i18n'
</script>
<template>
  <section>
    <i18n-t keypath="privacy.operator" tag="p" scope="global"
      ><template #imprint
        ><a href="https://bamboechop.at/imprint" target="_blank" rel="noopener noreferrer">{{
          t('privacy.imprint')
        }}</a></template
      >
      <template #email><a href="mailto:info@bamboechop.at">info@bamboechop.at</a></template></i18n-t
    >
    <h3>{{ t('privacy.hosting') }}</h3>
    <p>{{ t('privacy.host') }}</p>
    <p>{{ t('privacy.logs') }}</p>
    <h3>{{ t('privacy.statistics') }}</h3>
    <p>{{ t('privacy.umami') }}</p>
    <p>{{ t('privacy.analytics') }}</p>
    <p>{{ t('privacy.retention') }}</p>
    <h3>{{ t('privacy.twitch') }}</h3>
    <p>{{ t('privacy.scope') }}</p>
    <p>{{ t('privacy.data') }}</p>
    <i18n-t keypath="privacy.player" tag="p" scope="global"
      ><template #twitchPrivacy
        ><a
          href="https://legal.twitch.com/en/legal/privacy-notice/"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('privacy.twitchPrivacy') }}</a
        ></template
      >
      <template #cookies
        ><a
          href="https://legal.twitch.com/en/legal/cookie-policy/"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('privacy.cookies') }}</a
        ></template
      ></i18n-t
    >
    <h3>{{ t('privacy.files') }}</h3>
    <p>{{ t('privacy.checks') }}</p>
    <p>{{ t('privacy.rights') }}</p>
    <h3>{{ t('privacy.browser') }}</h3>
    <p>{{ t('privacy.preferences') }}</p>
    <p>{{ t('privacy.session') }}</p>
    <h3>{{ t('privacy.choices') }}</h3>
    <i18n-t keypath="privacy.revoke" tag="p" scope="global"
      ><template #settings
        ><a
          href="https://www.twitch.tv/settings/connections"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('privacy.settings') }}</a
        ></template
      ></i18n-t
    >
    <h3>{{ t('privacy.requests') }}</h3>
    <i18n-t keypath="privacy.contact" tag="p" scope="global"
      ><template #email><a href="mailto:info@bamboechop.at">info@bamboechop.at</a></template>
      <template #authority
        ><a href="https://dsb.gv.at/" target="_blank" rel="noopener noreferrer">{{
          t('privacy.authority')
        }}</a></template
      ></i18n-t
    >
  </section>
</template>
