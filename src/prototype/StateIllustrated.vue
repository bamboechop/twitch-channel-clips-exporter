<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, RotateCcw } from '@lucide/vue'
import { states, type IllustratedKey } from './states'
const { scenario } = defineProps<{ scenario: IllustratedKey }>()
const emit = defineEmits<{ go: [string, boolean] }>()
const info = computed(() => states[scenario])
</script>
<template>
  <component
    :is="scenario === 'nomatch' ? 'section' : 'main'"
    class="state-preview"
    :class="'state-' + info.kind.toLowerCase()"
  >
    <div class="state-illustrated">
      <svg class="signal" viewBox="0 0 220 124" shape-rendering="crispEdges" aria-hidden="true">
        <g fill="#40345f">
          <path d="M37 106h148v3H37zM23 111h46v2H23zm139 0h32v2h-32zM52 115h117v2H52Z" />
          <path d="M41 54h-8v2h8zm135 27h10v2h-10zM53 29h5v2h-5z" />
        </g>
        <g class="sparkles" fill="var(--state-accent)">
          <path
            d="M40 68h3v5h5v3h-5v5h-3v-5h-5v-3h5zm137-40h2v4h4v2h-4v4h-2v-4h-4v-2h4zm-14 40h2v3h3v2h-3v3h-2v-3h-3v-2h3zM28 34h3v3h-3zm29 53h3v3h-3zm126-31h4v4h-4zm-54-43h3v3h-3z"
          />
        </g>
        <g class="receiver">
          <path fill="#8974be" d="M105 36 83 14h5l20 20 12-13h6l-16 17z" />
          <path fill="#ddcfff" d="M82 12h7v7h-7zm38 7h6v6h-6z" />
          <path fill="#7050b9" d="M76 90h16v16H76zm53 0h16v16h-16z" />
          <path fill="#52368e" d="M70 35h81v4h5v5h4v44h-4v6h-5v4H69v-5h-5V42h6z" />
          <path fill="#9370ed" d="M67 34h80v4h5v50h-5v5H66v-4h-5V39h6z" />
          <path fill="#ceafff" d="M67 33h78v4H68v5h-3v44h-4V39h6z" />
          <path fill="#413268" d="M74 43h53v4h5v32h-5v5H74v-4h-5V48h5z" />
          <path fill="#191932" d="M76 46h49v4h4v27h-4v4H76v-4h-4V51h4z" />
          <path fill="#7758ba" d="M78 49h17v2H78zm-3 3h3v5h-3z" />
          <path
            fill="#463167"
            d="M136 47h10v10h-10zm0 16h10v10h-10zM135 78h12v2h-12zm0 4h12v2h-12z"
          />
          <path fill="#e1caff" d="M136 46h8v8h-8zm0 16h8v8h-8z" />
          <path fill="var(--state-accent)" d="M75 87h6v3h-6z" />
          <g fill="var(--state-accent)">
            <g v-if="info.kind === 'Loading'">
              <rect
                v-for="i in 3"
                :key="i"
                :x="76 + i * 11"
                y="62"
                width="6"
                height="6"
                class="wait-dot"
                :style="{ animationDelay: i * 140 + 'ms' }"
              />
            </g>
            <path
              v-else-if="info.kind === 'Empty'"
              d="M86 56h6v9h-6zm22 0h6v9h-6zm-12 12h8v5h-8z"
            />
            <path
              v-else
              d="M84 55h5v3h5v4h-5v4h-5v-4h4v-4h-4zm31 0h-5v3h-5v4h5v4h5v-4h-4v-4h4zM94 69h12v3H94zm-3 3h4v3h-4zm14 0h4v3h-4z"
            />
          </g>
          <path
            v-if="info.kind === 'Error'"
            fill="var(--state-accent)"
            d="M152 13h5v11h-5zm0 14h5v4h-5z"
          />
        </g>
      </svg>
      <h1 v-if="info !== states.nomatch">{{ info.area }}</h1>

      <div class="state-message" :role="info.kind === 'Error' ? 'alert' : 'status'">
        <h2>{{ info.title }}</h2>
        <p>{{ info.body }}</p>
      </div>
      <div class="state-actions">
        <button
          :class="{ primary: info.kind !== 'Loading' }"
          @click="emit('go', info.target, true)"
        >
          <RotateCcw v-if="info.target === 'loading'" />
          {{ info.action }}
          <ArrowRight v-if="['connecting', 'review'].includes(info.target)" />
        </button>
        <button v-if="'secondary' in info" class="plain" @click="emit('go', info.back, false)">
          {{ info.secondary }}
        </button>
      </div>
      <p class="illustrated-hint">{{ info.detail }}</p>
    </div>
  </component>
</template>
