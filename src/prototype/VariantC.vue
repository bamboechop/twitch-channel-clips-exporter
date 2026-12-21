<template>
  <div class="workspace focus">
    <div class="flexible">
      <slot name="controls" />
      <div class="sheet">
        <slot name="bulk" />
        <div class="playlist"><slot name="playlist" /></div>
      </div>
    </div>
    <aside class="monitor"><slot name="player" /><slot name="selection" /></aside>
  </div>
</template>
