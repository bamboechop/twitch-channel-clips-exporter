<template>
  <div class="workspace">
    <div class="flexible">
      <div class="library-controls"><slot name="controls" /></div>
      <div class="sheet">
        <slot name="bulk" />
        <slot name="table" />
      </div>
    </div>
    <aside class="basket"><slot name="selection" /></aside>
  </div>
</template>
