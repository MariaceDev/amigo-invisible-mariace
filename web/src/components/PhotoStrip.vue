<template>
  <div v-if="photos.length || canAdd" class="photo-strip">
    <div v-for="photo in photos" :key="photo.id" class="photo-thumb">
      <button class="photo-open" aria-label="Ver la foto" @click="emit('open', photo.image)">
        <img :src="photo.image" alt="Foto de un regalo" loading="lazy" />
      </button>
      <button v-if="removable" class="photo-remove" aria-label="Quitar la foto" @click="emit('remove', photo.id)">
        ✕
      </button>
    </div>
    <label v-if="canAdd" class="photo-add" :class="{ busy }">
      <input type="file" accept="image/*" hidden :disabled="busy" @change="onPick" />
      <span class="photo-add-plus">{{ busy ? "…" : "+" }}</span>
      <span>{{ busy ? "Subiendo" : "Foto" }}</span>
    </label>
  </div>
</template>

<script setup lang="ts">
import type { WishPhoto } from "../api";

defineProps<{ photos: WishPhoto[]; removable?: boolean; canAdd?: boolean; busy?: boolean }>();
const emit = defineEmits<{ open: [src: string]; remove: [id: string]; add: [file: File] }>();

function onPick(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file) emit("add", file);
}
</script>
