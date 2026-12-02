<template>
  <LoadingElf v-if="!group" text="Cargando el grupo…" />

  <div v-else class="stack">
    <div class="me-header">
      <div class="me-names">
        <span class="me-group">{{ group.name }}</span>
        <span class="me-hello">Hola, {{ me?.name ?? "" }}</span>
      </div>
      <button class="btn-small" @click="emit('logout')">Salir</button>
    </div>

    <section v-if="!open" class="dark" style="padding: 24px; gap: 8px">
      <div style="font-size: 16px">Tu amigo invisible se revela en</div>
      <div class="countdown">{{ formatCountdown(group.revealAt.getTime() - now) }}</div>
      <div style="font-size: 15px">{{ formatReveal(group.revealAt) }}</div>
    </section>

    <section v-else-if="group.pairs && !shown" class="dark" style="padding: 28px 24px">
      <div class="day-title">¡Ha llegado el día!</div>
      <div style="font-size: 16px">Asegúrate de que nadie mira tu pantalla.</div>
      <button class="btn-reveal" @click="reveal">Descubrir a quién le regalo</button>
    </section>

    <section v-else-if="group.pairs && target" class="dark pop">
      <div style="font-size: 17px">Psst, {{ me?.name }}… te ha tocado</div>
      <div class="big-pill target-pill">{{ target.name }}</div>
      <div class="wishlist">
        <div class="wishlist-label">Su lista de deseos</div>
        <div v-if="target.wishes.trim()" class="wishes">{{ target.wishes }}</div>
        <div v-else-if="!photosOf(target.id).length" class="wishes">No ha pedido nada. Toca improvisar (o investigar).</div>
        <PhotoStrip :photos="photosOf(target.id)" @open="viewing = $event" />
      </div>
      <button class="btn-ghost" @click="shown = false">Ocultar</button>
    </section>

    <section v-else-if="!group.pairs && members.length >= MIN_MEMBERS" class="dark" style="padding: 24px">
      <div class="day-title">Haciendo el sorteo…</div>
    </section>

    <div v-if="open && !group.pairs && members.length < MIN_MEMBERS" class="warning">
      Se necesitan al menos 3 personas apuntadas para hacer el sorteo.
    </div>

    <!-- Siempre a mano: se queda arriba al bajar por la página. -->
    <div ref="tabsBar" class="tabs-bar">
      <div class="tabs" role="tablist">
        <button role="tab" :aria-selected="tab === 'wishes'" :class="{ active: tab === 'wishes' }" @click="openWishes">
          Deseos
        </button>
        <button role="tab" :aria-selected="tab === 'chat'" :class="{ active: tab === 'chat' }" @click="openChat">
          Chat
          <span v-if="unread" class="tab-badge">{{ unread > 99 ? "99+" : unread }}</span>
        </button>
      </div>
    </div>

    <ChatRoom v-if="tab === 'chat'" :session="session" :messages="messages" :members="members" />

    <section v-if="tab === 'wishes'" class="members">
      <div class="members-title">
        <h2>Participantes y deseos</h2>
        <span class="subtle" style="font-size: 15px">{{ members.length }}</span>
      </div>

      <div v-if="me" class="my-wishes">
        <div class="member-name">
          <span>{{ me.name }}</span>
          <span class="tag-me">Tú</span>
        </div>
        <textarea
          v-model="myWishes"
          rows="3"
          maxlength="1000"
          placeholder="¿Qué te gustaría? Calcetines divertidos, un libro, chocolate…"
          @input="queueSave"
          @blur="saveNow"
        />
        <PhotoStrip
          :photos="myPhotos"
          removable
          :can-add="myPhotos.length < MAX_WISH_PHOTOS"
          :busy="uploading"
          @open="viewing = $event"
          @remove="removePhoto"
          @add="addPhoto"
        />
        <div v-if="photoError" class="error">{{ photoError }}</div>
        <div class="hint" style="font-size: 13px">{{ saveLabel }}</div>
      </div>

      <div v-for="member in others" :key="member.id" class="member">
        <strong>{{ member.name }}</strong>
        <span v-if="member.wishes.trim()">{{ member.wishes }}</span>
        <span v-else-if="!photosOf(member.id).length" class="empty">Todavía no ha pedido nada</span>
        <PhotoStrip :photos="photosOf(member.id)" @open="viewing = $event" />
      </div>
    </section>

    <!-- Después del sorteo ya no se puede apuntar nadie: no se ofrece el código. -->
    <section v-if="tab === 'wishes' && !group.pairs" class="share">
      <div style="font-size: 15px">¿Falta alguien? Pásale el código:</div>
      <div class="share-row">
        <span class="share-code">{{ group.code }}</span>
        <button class="btn-copy" @click="copy(group.code)">{{ copyLabel }}</button>
      </div>
    </section>
  </div>

  <ConfettiBurst v-if="burst" :key="burst" />
  <ImageViewer v-if="viewing" :src="viewing" @close="viewing = null" />
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import LoadingElf from "./LoadingElf.vue";
import {
  addWishPhoto,
  deleteWishPhoto,
  drawIfDue,
  saveWishes,
  watchGroup,
  watchMembers,
  watchMessages,
  watchWishPhotos,
  type Group,
  type Member,
  type Message,
  type Session,
  type WishPhoto,
} from "../api";
import { ImageError, shrinkImage } from "../image";
import { countUnread, formatCountdown, formatReveal, MAX_WISH_PHOTOS, MIN_MEMBERS } from "../logic";
import { useCopy } from "../useCopy";
import ChatRoom from "./ChatRoom.vue";
import ConfettiBurst from "./ConfettiBurst.vue";
import ImageViewer from "./ImageViewer.vue";
import PhotoStrip from "./PhotoStrip.vue";

const props = defineProps<{ session: Session }>();
const emit = defineEmits<{ logout: [] }>();

const group = ref<Group | null>(null);
const members = ref<Member[]>([]);
const now = ref(Date.now());
const shown = ref(false);
const burst = ref(0);
const { copy, copyLabel } = useCopy();

const me = computed(() => members.value.find((m) => m.id === props.session.member) ?? null);
const others = computed(() => members.value.filter((m) => m.id !== props.session.member));
const open = computed(() => !!group.value && now.value >= group.value.revealAt.getTime());
const target = computed(() => {
  const id = group.value?.pairs?.[props.session.member];
  return id ? (members.value.find((m) => m.id === id) ?? null) : null;
});

// ---------- Fotos de los regalos ----------

const photos = ref<WishPhoto[]>([]);
const viewing = ref<string | null>(null);
const uploading = ref(false);
const photoError = ref("");

const myPhotos = computed(() => photosOf(props.session.member));
function photosOf(id: string): WishPhoto[] {
  return photos.value.filter((p) => p.member === id);
}

async function addPhoto(file: File) {
  uploading.value = true;
  photoError.value = "";
  try {
    await addWishPhoto(props.session, await shrinkImage(file));
  } catch (err) {
    photoError.value = err instanceof ImageError ? err.message : "No se ha podido subir la foto. Revisa la conexión.";
  } finally {
    uploading.value = false;
  }
}

async function removePhoto(id: string) {
  if (!confirm("¿Quitar esta foto de tu lista?")) return;
  photoError.value = "";
  try {
    await deleteWishPhoto(props.session, id);
  } catch {
    photoError.value = "No se ha podido quitar la foto. Revisa la conexión.";
  }
}

// ---------- Chat y mensajes sin leer ----------

const tab = ref<"wishes" | "chat">("wishes");
const messages = ref<Message[]>([]);
const seenKey = `amigo-invisible-chat-visto-${props.session.code}-${props.session.member}`;

function readSeen(): number {
  try {
    return Number(localStorage.getItem(seenKey) ?? 0) || 0;
  } catch {
    return 0;
  }
}
const lastSeen = ref(readSeen());

function markSeen() {
  const last = messages.value.at(-1)?.createdAt.getTime() ?? Date.now();
  lastSeen.value = Math.max(lastSeen.value, last);
  try {
    localStorage.setItem(seenKey, String(lastSeen.value));
  } catch {
    // Sin localStorage: el aviso se reinicia al recargar.
  }
}

const unread = computed(() =>
  tab.value === "chat" ? 0 : countUnread(messages.value, props.session.member, lastSeen.value),
);

const tabsBar = ref<HTMLElement | null>(null);

function openChat() {
  tab.value = "chat";
  markSeen();
}

/** Al volver a los deseos, se ven desde el principio de la lista. */
function openWishes() {
  if (tab.value === "wishes") return;
  tab.value = "wishes";
  void nextTick(() => {
    const bar = tabsBar.value;
    const first = bar?.nextElementSibling;
    if (!bar || !first) return;
    const hidden = bar.offsetHeight - first.getBoundingClientRect().top;
    if (hidden > 0) window.scrollBy({ top: -hidden });
  });
}

watch(messages, () => {
  if (tab.value === "chat") markSeen();
});

// ---------- Lista de deseos: se guarda sola ----------

const myWishes = ref("");
const dirty = ref(false);
const saveLabel = ref("Todos pueden ver tu lista. Se guarda sola.");
let saveTimer: ReturnType<typeof setTimeout> | undefined;

// Lo que llega de Firestore no pisa lo que se está escribiendo.
watch(me, (value) => {
  if (value && !dirty.value) myWishes.value = value.wishes;
});

function queueSave() {
  dirty.value = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 800);
}

async function saveNow() {
  clearTimeout(saveTimer);
  if (!dirty.value) return;
  const text = myWishes.value;
  try {
    await saveWishes(props.session, text);
    if (myWishes.value === text) dirty.value = false;
    saveLabel.value = "Todos pueden ver tu lista. Se guarda sola.";
  } catch {
    saveLabel.value = "No se ha podido guardar. Revisa la conexión.";
  }
}

// ---------- Sorteo y cuenta atrás ----------

let lastTry = 0;
async function tryDraw() {
  if (!group.value || group.value.pairs || !open.value) return;
  if (members.value.length < MIN_MEMBERS || Date.now() - lastTry < 5000) return;
  lastTry = Date.now();
  try {
    await drawIfDue(group.value.code, members.value.map((m) => m.id));
  } catch {
    // El reloj del móvil puede ir adelantado: se reintenta en el siguiente tic.
  }
}

function reveal() {
  shown.value = true;
  burst.value = Date.now();
  setTimeout(() => (burst.value = 0), 4500);
}

let stopGroup: (() => void) | undefined;
let stopMembers: (() => void) | undefined;
let stopMessages: (() => void) | undefined;
let stopPhotos: (() => void) | undefined;
let ticker: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  stopGroup = watchGroup(props.session.code, (g) => {
    if (!g) emit("logout");
    else group.value = g;
  });
  stopMembers = watchMembers(props.session.code, (list) => (members.value = list));
  stopMessages = watchMessages(props.session.code, (list) => (messages.value = list));
  stopPhotos = watchWishPhotos(props.session.code, (list) => (photos.value = list));
  ticker = setInterval(() => {
    now.value = Date.now();
    void tryDraw();
  }, 1000);
});

onBeforeUnmount(() => {
  void saveNow();
  stopGroup?.();
  stopMembers?.();
  stopMessages?.();
  stopPhotos?.();
  clearInterval(ticker);
});
</script>
