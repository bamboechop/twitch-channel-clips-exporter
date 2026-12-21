<script setup lang="ts">
// Fixed seed keeps the pixel landscape still while switching prototypes.
let seed = 728
function random(max: number) {
  seed = (seed * 16807) % 2147483647
  return Math.floor((seed / 2147483647) * max)
}
const stars = Array.from({ length: 190 }, () => ({
  x: random(640),
  y: random(148),
  opacity: 0.25 + random(75) / 100,
}))
const clouds = Array.from({ length: 43 }, () => ({
  x: random(640) - 30,
  y: 96 + random(76),
  width: 8 + random(64),
  height: 1 + random(3),
}))
const ripples = Array.from({ length: 260 }, () => ({
  x: random(640),
  y: 224 + random(95),
  width: 3 + random(36),
}))
const shimmer = Array.from({ length: 52 }, () => ({
  x: 461 + random(36) - random(36),
  y: 220 + random(55),
  width: 4 + random(22),
}))
const forest = Array.from({ length: 160 }, (_, i) => {
  const x = i * 4
  const y = 167 + Math.min(x,640-x)*0.37 + Math.sin(x/22)*4
  return { x, y, size: 0.24 + random(40) / 100 }
}).filter(({x})=> x < 218 || x > 426)
</script>
<template>
  <svg
    class="valley"
    viewBox="0 0 640 360"
    aria-hidden="true"
    preserveAspectRatio="xMidYMid slice"
    shape-rendering="crispEdges"
  >
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="#161430" />
        <stop offset=".38" stop-color="#453575" />
        <stop offset=".66" stop-color="#9260b4" />
        <stop offset=".88" stop-color="#f88a99" />
        <stop offset="1" stop-color="#ffbf98" />
      </linearGradient>
      <linearGradient id="water" x2="0" y2="1">
        <stop stop-color="#bd77a9" />
        <stop offset=".4" stop-color="#604984" />
        <stop offset="1" stop-color="#17152d" />
      </linearGradient>
      <radialGradient id="glow">
        <stop stop-color="#ffdca9" stop-opacity=".48" />
        <stop offset="1" stop-color="#ffbf89" stop-opacity="0" />
      </radialGradient>
      <path
        id="pine"
        d="M0 -63L-3 -50H-2L-7 -41H-4L-10 -30H-6L-14 -18H-8L-17 -5H-2V1H2V-5H17L8 -18H14L6 -30H10L4 -41H7L2 -50H3Z"
      />
      <path id="spark" d="M0 -3V3M-2 0H2" stroke="#fff4e3" stroke-width="1" />
    </defs>
    <path fill="url(#sky)" d="M0 0H640V222H0Z" />
    <g fill="#f3e4ff">
      <rect
        v-for="(s, i) in stars"
        :key="i"
        :x="s.x"
        :y="s.y"
        :opacity="s.opacity"
        width="1"
        height="1"
      />
      <use href="#spark" x="85" y="58" />
      <use href="#spark" x="530" y="82" />
      <use href="#spark" x="195" y="102" />
      <use href="#spark" x="156" y="42" />
      <use href="#spark" x="571" y="28" />
    </g>
    <path d="M98 96l62 -30 -60 32zM544 57l35 -18 -33 19z" fill="#dacaff" opacity=".8" />
    <g class="valley-moon">
      <circle cx="471" cy="106" r="77" fill="url(#glow)" />
      <circle cx="471" cy="106" r="24" fill="#ffe5b6" />
    </g>
    <g fill="#ffc5b0" opacity=".38">
      <rect
        v-for="(c, i) in clouds"
        :key="i"
        :x="c.x"
        :y="c.y"
        :width="c.width"
        :height="c.height"
      />
      <path d="M444 118h54v2h-54zm30 -6h57v2h-57zM21 127h97v2H21z" />
    </g>
    <path
      fill="#985a97"
      d="M0 122L42 144 68 135 118 160 185 116 228 162 310 188 373 158 408 129 453 164 501 144 528 156 585 118 640 160V226H0Z"
    />
    <path
      fill="#ee9caa"
      d="M151 138l34 -22 18 19 -17 -11 -4 5 -4 -2zm227 17 30 -26 22 17 -16 -6 -6 -5 -8 12 -2 -5zm166 -9 41 -28 -15 15 -7 -1z"
    />
    <path
      fill="#654581"
      d="M0 134L76 101 145 171 169 156 221 194 325 215 389 193 445 158 465 177 544 115 607 156 640 138V228H0Z"
    />
    <path
      fill="#b4719d"
      d="M76 101l69 70 -34 -22 -12 -18 -11 -5zm389 76 79 -62 -25 28 -12 4 -8 12z"
    />
    <path
      fill="#453570"
      d="M0 131L88 163 109 155 196 206 280 218 417 209 496 183 520 163 541 167 640 104V229H0Z"
    />
    <path fill="url(#water)" d="M0 219H640V360H0Z" />
    <g fill="#e1a9de" opacity=".24">
      <rect v-for="(r, i) in ripples" :key="i" :x="r.x" :y="r.y" :width="r.width" height="1" />
    </g>
    <g fill="#ffb5a2" opacity=".66">
      <rect v-for="(r, i) in shimmer" :key="i" :x="r.x" :y="r.y" :width="r.width" height="1" />
    </g>
    <g fill="#29224c">
      <path d="M0 166L125 211 205 238 228 254H0ZM640 162L532 210 469 228 420 252H640Z" />
      <use
        v-for="(t, i) in forest"
        :key="i"
        href="#pine"
        :transform="'translate(' + t.x + ' ' + t.y + ') scale(' + t.size + ')'"
      />
    </g>
    <g fill="#16142d">
      <path d="M0 174L49 214 121 229 161 231 182 245 201 254 166 264 114 269H0Z" />
      <path
        d="M94 181h47v5H94zm6 4h3v47h-3zm31 0h3v47h-3zM98 177h38v-14H98zm-5 -14 24 -11 24 11zM114 151h1v-21h-1z"
      />
      <path
        fill="none"
        stroke="#16142d"
        stroke-width="2.5"
        d="M102 186l30 40m0 -40 -30 40m-7 -43h45v-8H95zm0 -4h45"
      />
      <path fill="#ffb676" d="M101 165h7v8h-7zm9 0h7v8h-7zm9 0h7v8h-7zm9 0h6v8h-6z" />
      <path fill="#fa92a4" d="M113 130h3v2h-3z" />
      <use href="#pine" transform="translate(67 234) scale(1.3)" />
      <use href="#pine" transform="translate(153 242) scale(.8)" />
      <use href="#pine" transform="translate(35 222) scale(2.2)" />
      <path d="M640 177L572 220 523 275 445 290 400 316 271 312 195 289 99 266 0 223V360H640Z" />
      <use href="#pine" transform="translate(582 243) scale(2.2)" />
      <use href="#pine" transform="translate(537 279) scale(1.55)" />
    </g>
    <g fill="#0e0e1a">
      <path d="M0 241L154 279 230 320 359 332 556 272 640 209V360H0Z" />
      <use
        v-for="(x, i) in [5, 36, 81, 184, 205, 470, 527, 566, 615, 639]"
        :key="x"
        href="#pine"
        :transform="
          'translate(' +
          x +
          ' 314) scale(' +
          [3.8, 2.1, 1.4, 1, 0.65, 0.7, 1.25, 1.55, 3.8, 2.9][i] +
          ')'
        "
      />
    </g>
  </svg>
</template>
