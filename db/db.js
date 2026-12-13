import { combineExerciseAliases } from "../models/exercise-names.js";
import { correctHighRowBaseWeight } from "../models/weight-corrections.js";
let database;
async function open() {
  if (database) return database;
  database = await new Promise((resolve, reject) => {
    const r = indexedDB.open("repanda-db", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("state");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return database;
}
export async function readState() {
  const db = await open();
  const state = await new Promise((resolve, reject) => {
    const r = db.transaction("state").objectStore("state").get("journal");
    r.onsuccess = () => resolve(r.result || { workouts: [], active: null });
    r.onerror = () => reject(r.error);
  });
  const renamed = combineExerciseAliases(state);
  const corrected = correctHighRowBaseWeight(state);
  if (renamed || corrected) await writeState(state);
  return state;
}
export async function writeState(state) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("state", "readwrite");
    tx.objectStore("state").put(state, "journal");
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Save interrupted"));
  });
}
