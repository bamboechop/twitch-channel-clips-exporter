<template>
  <div class="workspace">
    <slot name="sidebar" />
    <div class="flexible">
      <div class="library-controls"><slot name="controls" /></div>
      <div class="sheet">
        <slot name="bulk" />
        <slot name="table" />
      </div>
      <slot name="footer" />
    </div>
    <aside class="basket"><slot name="selection" /></aside>
  </div>
</template>
