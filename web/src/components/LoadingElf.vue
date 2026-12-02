<template>
  <!-- «Cargando»: un elfo bailando una jiga irlandesa en el centro de la pantalla. -->
  <div class="loading-elf" role="status" aria-live="polite">
    <div class="loading-elf-dancer">
      <div class="loading-elf-hop">
        <ElfFigure dance :scale="1.4" hat="#BC4749" tunic="#6A994E" />
      </div>
      <div class="loading-elf-shadow" />
    </div>
    <div class="loading-elf-text">{{ text }}</div>
  </div>
</template>

<script setup lang="ts">
import ElfFigure from "./ElfFigure";

withDefaults(defineProps<{ text?: string }>(), { text: "Cargando…" });
</script>
