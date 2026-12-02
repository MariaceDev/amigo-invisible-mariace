<template>
  <Teleport to="body">
    <div class="viewer" role="dialog" aria-label="Foto" @click="emit('close')">
      <img :src="src" alt="Foto a tamaño completo" />
      <button class="viewer-close" aria-label="Cerrar">✕</button>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";

defineProps<{ src: string }>();
const emit = defineEmits<{ close: [] }>();

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") emit("close");
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>
