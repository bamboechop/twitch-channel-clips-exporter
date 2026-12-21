<script setup lang="ts">
// Original sample thumbnails. Seeded landscapes stand in for Twitch's preview images.
import { computed } from 'vue'
import type { Clip } from './fixtures'
const props = defineProps<{ clip: Clip; time?: number }>()
const sample = computed(() => props.time !== undefined)
const picture = computed(() => {
  const { id, game } = props.clip
  const city = game === 'Lost Signal' || game === 'Software Development'
  const car = game === 'Alpine Drift'
  let seed = id * 311 + 31
  const rand = (n: number) => {
    seed = (seed * 16807) % 2147483647
    return Math.floor((seed / 2147483647) * n)
  }
  const [sky, haze, sun, far, mid, near, dark, accent] = [
    ['#733854', '#ff9465', '#ffdfa0', '#a6484a', '#64324b', '#311f3e', '#150f28', '#eb4337'],
    ['#201652', '#cf4ca4', '#ffcb8f', '#763686', '#432676', '#27164c', '#0c1130', '#53e0e9'],
    ['#266481', '#95eed3', '#fff9c1', '#428e98', '#1b5962', '#163c47', '#0a1e2b', '#ffa04b'],
    ['#2975bd', '#fcdefa', '#fffcea', '#767fc6', '#47478b', '#29346b', '#181c40', '#fcd32e'],
    ['#874945', '#ffc777', '#fff2c2', '#c5804f', '#80523c', '#4f3936', '#191d2b', '#89c97b'],
    ['#52417f', '#fea396', '#fff4d8', '#9b6b99', '#625487', '#383457', '#201f36', '#79afdd'],
  ][id % 6]
  const rect = (x: number, y: number, w: number, h: number, c: string) =>
    '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'
  const poly = (d: string, c: string) => '<path d="' + d + '" fill="' + c + '"/>'
  const sx = 24 + rand(108)
  let body =
    '<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="' +
    sky +
    '"/><stop offset="1" stop-color="' +
    haze +
    '"/></linearGradient></defs>' +
    rect(0, 0, 160, 63, 'url(#a)') +
    '<circle cx="' +
    sx +
    '" cy="29" r="13" fill="' +
    sun +
    '"/>'
  for (let i = 0; i < 20; i++) body += rect(rand(160), rand(35), rand(26), 1 + rand(2), haze + '71')
  for (let k = 0; k < 3; k++) {
    const c = [far, mid, near][k]
    if (city) {
      for (let x = -5; x < 160; x += 6 + rand(9)) {
        const y = 8 + rand(32) + k * 13,
          w = 5 + rand(14)
        body += rect(x, y, w, 90 - y, c) + rect(x + 3, y - 6, 1, 7, c)
        for (let j = 0; j < 20; j++)
          body += rect(x + rand(w - 1), y + rand(39), 1 + rand(2), 1, rand(3) ? dark : haze)
        if (rand(4) === 1) body += rect(x, y, 1, 18, accent)
      }
    } else {
      for (let x = -22; x < 190; x += 12 + rand(14)) {
        const y = 9 + rand(23) + k * 16
        body += poly('M' + x + ' ' + y + 'l-55 56h110Z', c)
        body += poly('M' + x + ' ' + y + 'l-8 9 6 -3 5 4Z', k === 0 ? sun + 'bb' : dark + '44')
      }
    }
  }
  body += rect(0, 61, 160, 29, near)
  if (!city)
    for (let i = 0; i < 58; i++) {
      const x = rand(160),
        h = 7 + rand(27),
        y = 56 + rand(20)
      if (x < 55 || x > 110)
        body +=
          poly('M' + x + ' ' + (y - h) + 'l-6 ' + h + 'h12Z', dark) + rect(x - 1, y, 2, 5, dark)
    }
  let actor = ''
  if (car || city) {
    body +=
      poly('M67 60h26l75 30H-8Z', dark) +
      poly('M73 60h1L20 90h-6Z', sun) +
      poly('M86 60h1l60 30h-6Z', sun)
    if (car) {
      actor =
        rect(55, 74, 50, 9, dark) +
        rect(59, 64, 42, 16, accent) +
        rect(64, 57, 32, 12, accent) +
        rect(66, 59, 28, 8, dark) +
        rect(56, 69, 48, 9, accent) +
        rect(57, 70, 46, 5, dark) +
        rect(59, 71, 10, 3, '#ffded1') +
        rect(91, 71, 10, 3, '#ffded1') +
        rect(76, 75, 8, 3, sun)
    } else body += rect(4, 26, 6, 40, accent) + rect(139, 36, 14, 21, haze)
    if (city)
      actor =
        rect(75, 55, 7, 7, dark) +
        rect(73, 62, 11, 18, dark) +
        rect(74, 77, 3, 9, dark) +
        rect(80, 77, 3, 9, dark) +
        rect(73, 62, 11, 2, accent)
  } else {
    body += poly('M75 61h14L70 70l58 20H61l-7-21Z', haze)
    body +=
      rect(79, 50, 33, 21, dark) +
      poly('M73 52l22-18 24 18Z', dark) +
      rect(84, 56, 7, 7, accent) +
      rect(99, 55, 7, 16, sun) +
      rect(106, 33, 4, 13, dark)
    for (let i = 0; i < 50; i++)
      body += rect(rand(160), 73 + rand(18), rand(9), 1, rand(2) ? dark : near)
  }
  return {
    base: svg(body + (sample.value ? '' : actor)),
    actor,
    car,
    city,
    sun,
    haze,
    accent,
    rect,
  }
})
function svg(content: string) {
  return (
    'url("data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" shape-rendering="crispEdges">' +
        content +
        '</svg>',
    ) +
    '")'
  )
}
// A silent sample timeline for the modal. Only the foreground changes as the user seeks.
const foreground = computed(() => {
  const { actor, car, city, sun, haze, accent, rect } = picture.value
  const time = props.time ?? 0
  const frame = Math.floor(time * 16)
  let layer = ''
  if (car || city) {
    for (let i = 0; i < 10; i++) {
      const depth = ((i * 13 + frame * (car ? 4 : 1)) % 65) / 65
      const y = Math.round(30 * depth ** 2)
      const side = i < 5 ? -1 : 1
      layer += rect(79 + side * (4 + y), 60 + y, 1 + depth, 1 + depth * 4, sun)
    }
    const dx = Math.round(Math.sin(time * 1.8) * (car ? 11 : 3))
    const dy = car ? Number(frame % 9 === 2) : Math.round(Math.sin(time * 8))
    layer += '<g transform="translate(' + dx + ' ' + dy + ')">' + actor + '</g>'
    if (car) {
      for (let i = 0; i < 14; i++) {
        const age = (frame + i * 7) % 10
        layer += rect(
          80 + dx + (i % 2 ? 1 : -1) * (21 + age * 2),
          81 + age * 0.9 - (i % 3),
          2 + age * 0.6,
          2 + age * 0.25,
          haze + '75',
        )
      }
    } else {
      for (let i = 0; i < 16; i++)
        layer += rect((i * 37) % 160, (i * 19 + frame * 3) % 90, 1, 3, accent + '99')
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const age = (i * 7 + frame) % 48
      layer += rect(
        107 + Math.floor(age * 0.45),
        32 - Math.floor(age * 0.67),
        2 + age * 0.1,
        2 + age * 0.08,
        sun + '65',
      )
    }
    for (let i = 0; i < 60; i++)
      layer += rect(
        (i * 31 + Math.floor(frame * 0.3)) % 160,
        (i * 47 + Math.floor(frame * (1 + (i % 3)) * 0.4)) % 90,
        1,
        1,
        sun + 'bb',
      )
  }
  return svg(layer)
})
</script>
<template>
  <span class="scene" :style="{ backgroundImage: picture.base }">
    <span v-if="sample" class="scene" :style="{ backgroundImage: foreground }"></span>
    <small v-else>{{ clip.duration }}</small>
  </span>
</template>
