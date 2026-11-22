<template>
  <div class="page">
    <div class="column">
      <header class="header">
        <div class="pill-year">Navidad 2026</div>
        <h1 class="title">Amigo invisible</h1>
      </header>

      <div v-if="screen === 'home'" class="stack">
        <div class="intro">
          Cada uno se apunta desde su móvil. El día señalado, a cada persona le aparece a quién tiene que regalar. Ni
          antes ni después.
        </div>
        <button class="choice choice-primary" @click="goJoin('', false)">
          <span class="choice-title">Tengo un código</span>
          <span>Me apunto al grupo de la familia, o vuelvo a entrar</span>
        </button>
        <button class="link-organizer" @click="screen = 'organizer'">Soy la organizadora</button>
      </div>

      <!-- Ya entró alguien en este móvil: solo su PIN, o cambiar de usuario. -->
      <UnlockScreen
        v-else-if="screen === 'unlock' && remembered"
        :key="remembered.member"
        :remembered="remembered"
        @unlocked="onUnlocked"
        @switch="goJoin(remembered.code, true)"
        @organizer="screen = 'organizer'"
      />

      <OrganizerPanel v-else-if="screen === 'organizer'" @back="goStart" @create="screen = 'create'" @join="goJoin($event, false)" />

      <CreateGroup v-else-if="screen === 'create'" @back="screen = 'organizer'" @created="onCreated" />

      <GroupCreated
        v-else-if="screen === 'created' && created"
        :group="created"
        @join="goJoin($event, false)"
        @back="screen = 'organizer'"
      />

      <JoinGroup
        v-else-if="screen === 'join'"
        :key="`${joinCode}-${codeKnown}`"
        :initial-code="joinCode"
        :code-known="codeKnown"
        @back="goStart"
        @joined="onJoined"
      />

      <MySpace v-else-if="screen === 'me' && session" :key="session.login" :session="session" @logout="lock" />
    </div>
  </div>

  <ElvesDecor />
  <UpdatePrompt />
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import type { Group, Session } from "./api";
import CreateGroup from "./components/CreateGroup.vue";
import ElvesDecor from "./components/ElvesDecor.vue";
import GroupCreated from "./components/GroupCreated.vue";
import JoinGroup from "./components/JoinGroup.vue";
import MySpace from "./components/MySpace.vue";
import OrganizerPanel from "./components/OrganizerPanel.vue";
import UnlockScreen from "./components/UnlockScreen.vue";
import UpdatePrompt from "./components/UpdatePrompt.vue";
import { isValidCode, normalizeCode } from "./logic";
import { readRemembered, writeRemembered, type RememberedUser } from "./remembered";

type Screen = "home" | "unlock" | "organizer" | "create" | "created" | "join" | "me";

const remembered = ref<RememberedUser | null>(readRemembered());
const screen = ref<Screen>(remembered.value ? "unlock" : "home");
// La sesión solo vive en memoria: al cerrar la app hay que volver a poner el PIN.
const session = ref<Session | null>(null);
const created = ref<Group | null>(null);
const joinCode = ref("");
const codeKnown = ref(false);

/** El principio: el PIN del último usuario o, si no hay, la portada. */
function goStart() {
  screen.value = remembered.value ? "unlock" : "home";
}

function goJoin(code: string, known: boolean) {
  joinCode.value = code;
  codeKnown.value = known && isValidCode(code);
  screen.value = "join";
}

function onCreated(group: Group) {
  created.value = group;
  screen.value = "created";
}

function onJoined(value: Session, name: string) {
  remembered.value = { code: value.code, member: value.member, name };
  writeRemembered(remembered.value);
  session.value = value;
  screen.value = "me";
}

function onUnlocked(value: Session) {
  session.value = value;
  screen.value = "me";
}

/** «Salir»: vuelve a la pantalla del PIN. */
function lock() {
  session.value = null;
  goStart();
}

onMounted(() => {
  // Un enlace con ?codigo=NAV-1234 abre «Apúntate» con el código puesto.
  const fromLink = normalizeCode(new URLSearchParams(window.location.search).get("codigo") ?? "");
  if (!remembered.value && isValidCode(fromLink)) goJoin(fromLink, false);
});
</script>
