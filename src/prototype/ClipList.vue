<script setup lang="ts">
import { computed } from 'vue'
import { Check, Monitor, Smartphone } from '@lucide/vue'
import type { Clip } from './fixtures'
import { names, type Flow } from './exportDemo'
import Scene from './Scene.vue'
const props = defineProps<{ f: Flow; rows: Clip[]; pending?: boolean }>()
const formats = computed(() =>
  names.map((name, k) => ({ name, k })).filter(({ k }) => props.f.mode !== 1 - k),
)
</script>
<template>
  <div class="clip-list" :class="{ single: formats.length === 1 }">
    <div class="result labels">
      <span>Clip</span>
      <span v-for="{ name, k } in formats" :key="name"
        ><component :is="k ? Smartphone : Monitor" />{{ name }}</span
      >
    </div>
    <div v-for="c in rows" :key="c.id" class="result item">
      <div class="clip" :title="c.title">
        <Scene :clip="c" /><span class="caption"
          ><strong>{{ c.title }}</strong
          ><span>{{ c.day }}</span></span
        >
      </div>
      <span
        v-for="{ name, k } in formats"
        :key="name"
        :data-format="name"
        class="status"
        :class="pending ? 'pending' : f.status(c, k)"
      >
        <i v-if="pending" class="ghost" aria-hidden="true" />
        <template v-else>
          <Check v-if="['Ready', 'Verified', 'Saved'].includes(f.status(c, k))" />{{
            f.status(c, k)
          }}
        </template>
      </span>
    </div>
  </div>
</template>
