<template>
  <!-- Decoración: dos elfos. El que cuelga de arriba no se puede tocar
       (pointer-events: none); el que pasea por abajo se arrastra y se lanza
       con el dedo. Van dentro de marcos que recortan lo que se sale, para
       que en el móvil no haya scroll horizontal. -->
  <div class="fx-frame fx-frame-fixed">
  <WalkingElf />
  </div>

  <div class="fx-frame fx-frame-top">

  <div
    class="fx"
    style="
      position: absolute;
      top: 0;
      right: max(8px, calc(50% - 290px));
      transform-origin: top center;
      animation: swing 2.6s ease-in-out infinite;
      display: flex;
      flex-direction: column;
      align-items: center;
    "
  >
    <div style="width: 2px; height: 30px; background: #386641" />
    <div style="margin-top: -24px">
      <ElfFigure wave :scale="0.65" hat="#6A994E" tunic="#386641" />
    </div>
  </div>
  </div>
</template>

<script setup lang="ts">
import ElfFigure from "./ElfFigure";
import WalkingElf from "./WalkingElf.vue";
</script>
