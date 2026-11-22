/**
 * El último usuario que entró en este móvil. Solo se recuerda quién es (para
 * pedirle el PIN), nunca nada que permita entrar sin él.
 */
export type RememberedUser = {
  code: string;
  member: string;
  name: string;
};

const KEY = "amigo-invisible-usuario";

export function readRemembered(): RememberedUser | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<RememberedUser> | null;
    if (raw && typeof raw.code === "string" && typeof raw.member === "string" && typeof raw.name === "string") {
      return { code: raw.code, member: raw.member, name: raw.name };
    }
  } catch {
    // Sin localStorage (modo privado): se entra con nombre y PIN.
  }
  return null;
}

export function writeRemembered(user: RememberedUser): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(user));
    // La versión anterior guardaba la sesión entera: ya no.
    localStorage.removeItem("amigo-invisible-sesion");
  } catch {
    // Igual que arriba.
  }
}
