import type { SourceFile, Settings } from "../types";
import { defaultSettings } from "../types";
export interface Workspace {
  files: SourceFile[];
  activeId: string;
}
const fallback = (): Workspace => {
  const file = {
    id: crypto.randomUUID(),
    name: "未命名1.cpp",
    content: "",
    savedContent: "",
  };
  return { files: [file], activeId: file.id };
};
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("devcpp-web-511", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("workspace");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function loadWorkspace(): Promise<Workspace> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const req = db
        .transaction("workspace")
        .objectStore("workspace")
        .get("session");
      req.onsuccess = () =>
        resolve(req.result?.files?.length ? req.result : fallback());
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
export async function saveWorkspace(workspace: Workspace) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("workspace", "readwrite");
      tx.objectStore("workspace").put(workspace, "session");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export function loadSettings(): Settings {
  try {
    return {
      ...defaultSettings,
      ...JSON.parse(localStorage.getItem("devcpp-settings") || "{}"),
    };
  } catch {
    return { ...defaultSettings };
  }
}
export function storeSettings(settings: Settings) {
  localStorage.setItem("devcpp-settings", JSON.stringify(settings));
}
