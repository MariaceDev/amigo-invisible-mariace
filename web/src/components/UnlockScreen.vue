<template>
  <section class="card">
    <div style="display: flex; flex-direction: column; gap: 2px">
      <div class="subtle">{{ groupName || remembered.code }}</div>
      <h2>Hola, {{ remembered.name }}</h2>
    </div>

    <label class="field">
      Tu PIN
      <input
        ref="pinInput"
        :value="pin"
        class="input-pin"
        type="password"
        inputmode="numeric"
        maxlength="4"
        placeholder="••••"
        autocomplete="off"
        @input="onPin"
        @keyup.enter="enter"
      />
    </label>

    <div v-if="error" class="error">{{ error }}</div>
    <div class="actions">
      <button class="btn btn-outline" @click="emit('switch')">Cambiar de usuario</button>
      <button class="btn btn-primary" :disabled="busy" @click="enter">{{ busy ? "Entrando…" : "Entrar" }}</button>
    </div>
  </section>

  <button class="link-organizer" @click="emit('organizer')">Soy la organizadora</button>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getGroup, JoinError, unlock, type Session } from "../api";
import { cleanPin, isValidPin } from "../logic";
import type { RememberedUser } from "../remembered";

const props = defineProps<{ remembered: RememberedUser }>();
const emit = defineEmits<{ unlocked: [session: Session]; switch: []; organizer: [] }>();

const pin = ref("");
const error = ref("");
const busy = ref(false);
const groupName = ref("");
const pinInput = ref<HTMLInputElement | null>(null);

function onPin(event: Event) {
  const input = event.target as HTMLInputElement;
  pin.value = cleanPin(input.value);
  input.value = pin.value;
  error.value = "";
  if (pin.value.length === 4) void enter();
}

async function enter() {
  if (busy.value) return;
  if (!isValidPin(pin.value)) {
    error.value = "El PIN tiene que ser de 4 números.";
    return;
  }
  busy.value = true;
  try {
    emit("unlocked", await unlock(props.remembered.code, props.remembered.member, pin.value));
  } catch (err) {
    error.value = err instanceof JoinError ? err.message : "No se pudo entrar. Revisa la conexión e inténtalo otra vez.";
    pin.value = "";
    pinInput.value?.focus();
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  pinInput.value?.focus();
  try {
    groupName.value = (await getGroup(props.remembered.code))?.name ?? "";
  } catch {
    // Sin conexión: se enseña el código.
  }
});
</script>
