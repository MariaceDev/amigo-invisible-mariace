<template>
  <section class="chat">
    <div v-if="!messages.length" class="chat-empty">
      Aún no hay mensajes. Saluda, pregunta tallas o enseña ese regalo que te encantaría.
    </div>

    <template v-for="(msg, i) in messages" :key="msg.id">
      <div v-if="showDay(i)" class="chat-day">{{ dayLabel(msg.createdAt) }}</div>
      <div class="bubble-row" :class="{ mine: msg.member === me }">
        <div class="bubble">
          <div v-if="msg.member !== me && startsRun(i)" class="bubble-name">{{ nameOf(msg.member) }}</div>
          <button v-if="msg.image" class="bubble-photo" aria-label="Ver la foto" @click="viewing = msg.image">
            <img :src="msg.image" alt="Foto enviada al chat" loading="lazy" />
          </button>
          <div v-if="msg.text" class="bubble-text">{{ msg.text }}</div>
          <div class="bubble-time">{{ formatMessageTime(msg.createdAt) }}</div>
        </div>
      </div>
    </template>

    <div ref="end" />

    <div v-if="error" class="error">{{ error }}</div>

    <form class="composer" @submit.prevent="send">
      <label class="composer-photo" :class="{ busy: sending || preparing }" aria-label="Añadir una foto">
        <input type="file" accept="image/*" hidden :disabled="sending || preparing" @change="onPick" />
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path
            fill="currentColor"
            d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9Zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"
          />
        </svg>
      </label>
      <!-- La foto elegida va dentro de la caja de escribir, encima del texto. -->
      <!-- data-elf-floor: el elfo que pasea camina por encima de la caja. -->
      <div class="composer-box" data-elf-floor>
        <div v-if="pending || preparing" class="composer-preview">
          <span v-if="preparing" class="composer-preparing">Preparando la foto…</span>
          <div v-else-if="pending" class="composer-thumb">
            <img :src="pending" alt="Foto que vas a enviar" />
            <button type="button" class="photo-remove" aria-label="Quitar la foto" @click="pending = null">✕</button>
          </div>
        </div>
        <textarea
          v-model="text"
          rows="1"
          :maxlength="MAX_MESSAGE_LENGTH"
          :placeholder="pending ? 'Añade un comentario…' : 'Escribe un mensaje…'"
          enterkeyhint="send"
          @keydown.enter.exact.prevent="send"
        />
      </div>
      <button
        class="composer-send"
        type="submit"
        :disabled="sending || preparing || (!text.trim() && !pending)"
        aria-label="Enviar"
      >
        ➤
      </button>
    </form>

    <ImageViewer v-if="viewing" :src="viewing" @close="viewing = null" />
  </section>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";
import { sendMessage, type Member, type Message, type Session } from "../api";
import { ImageError, shrinkImage } from "../image";
import { formatMessageTime, MAX_MESSAGE_LENGTH } from "../logic";
import ImageViewer from "./ImageViewer.vue";

const props = defineProps<{ session: Session; messages: Message[]; members: Member[] }>();

const me = props.session.member;
const text = ref("");
const sending = ref(false);
const error = ref("");
const viewing = ref<string | null>(null);
/** Foto elegida y ya reducida, a la espera de que se pulse Enviar. */
const pending = ref<string | null>(null);
const preparing = ref(false);
const end = ref<HTMLElement | null>(null);

function nameOf(id: string): string {
  return props.members.find((m) => m.id === id)?.name ?? "Alguien";
}

/** El nombre solo en el primer mensaje seguido de cada persona. */
function startsRun(i: number): boolean {
  const prev = props.messages[i - 1];
  return !prev || prev.member !== props.messages[i]!.member || showDay(i);
}

function showDay(i: number): boolean {
  const prev = props.messages[i - 1];
  return !prev || prev.createdAt.toDateString() !== props.messages[i]!.createdAt.toDateString();
}

function dayLabel(date: Date): string {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 864e5);
  if (date.toDateString() === today.toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return date.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
}

async function send() {
  const value = text.value.trim();
  const image = pending.value;
  if ((!value && !image) || sending.value || preparing.value) return;
  sending.value = true;
  error.value = "";
  try {
    // Lo que haya escrito va como pie de foto.
    await sendMessage(props.session, value, image);
    text.value = "";
    pending.value = null;
  } catch {
    error.value = image
      ? "No se ha podido enviar la foto. Revisa la conexión."
      : "No se ha podido enviar. Revisa la conexión.";
  } finally {
    sending.value = false;
  }
}

async function onPick(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  preparing.value = true;
  error.value = "";
  try {
    pending.value = await shrinkImage(file);
  } catch (err) {
    error.value = err instanceof ImageError ? err.message : "No se ha podido preparar la foto. Prueba con otra.";
  } finally {
    preparing.value = false;
  }
}

function scrollToEnd(smooth: boolean) {
  void nextTick(() => end.value?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" }));
}

onMounted(() => scrollToEnd(false));
watch(
  () => props.messages.length,
  () => scrollToEnd(true),
);
</script>
