<template>
  <Teleport to="body">
    <div v-if="needRefresh && !dismissed" class="update-backdrop">
      <div class="update-card" role="alertdialog" aria-labelledby="update-title" aria-describedby="update-text">
        <div class="update-gift" aria-hidden="true">🎁</div>
        <h2 id="update-title">¡Hay una versión nueva!</h2>
        <p id="update-text">Actualiza para tener lo último de la app. Tarda un segundo y no se pierde nada.</p>
        <button class="btn btn-primary" :disabled="updating" @click="update">
          {{ updating ? "Actualizando…" : "Actualizar ahora" }}
        </button>
        <button class="update-later" :disabled="updating" @click="dismissed = true">Más tarde</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { useRegisterSW } from "virtual:pwa-register/vue";

// Cada cuánto se mira si hay versión nueva con la app abierta.
const CHECK_EVERY = 30 * 60 * 1000;

const dismissed = ref(false);
const updating = ref(false);
let registration: ServiceWorkerRegistration | undefined;
let timer: ReturnType<typeof setInterval> | undefined;

function check() {
  if (!registration || registration.installing || !navigator.onLine) return;
  void registration.update().catch(() => {
    // Sin conexión o servidor caído: se vuelve a probar más tarde.
  });
}

// Al volver a la app (estaba en segundo plano) se mira si hay versión nueva,
// y si dijeron «Más tarde», el aviso vuelve a salir.
function onVisible() {
  if (document.visibilityState !== "visible") return;
  dismissed.value = false;
  check();
}

const { needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_url, reg) {
    registration = reg;
    timer = setInterval(check, CHECK_EVERY);
    document.addEventListener("visibilitychange", onVisible);
  },
});

async function update() {
  updating.value = true;
  // Activa la versión nueva y recarga la página.
  await updateServiceWorker(true);
}

onBeforeUnmount(() => {
  clearInterval(timer);
  document.removeEventListener("visibilitychange", onVisible);
});
</script>
