import test from "node:test";
import assert from "node:assert/strict";
import {
  initialBoard,
  parseBackup,
  mergeBackup,
  patchTasks,
  nextHistory,
  tasksSchema,
} from "../lib/board.ts";
const { tasks } = initialBoard();
const fresh = { ...tasks[0], id: "fresh", title: "Nova tarefa" };
const json = (data) => JSON.stringify(data);
test("supports v1 array exports, UTF-8 BOM and snapshots without restoring the revision", () => {
  assert.deepEqual(parseBackup(json(tasks)), tasks);
  assert.deepEqual(parseBackup("\uFEFF" + json({ tasks, version: 22 })), tasks);
  assert.deepEqual(parseBackup("[]"), []);
});
test("rejects broken JSON, invalid values and duplicate identifiers", () => {
  for (const bad of [
    "{",
    "null",
    "{}",
    json([fresh, fresh]),
    json([{ ...fresh, due: "2026-02-30" }]),
    json([{ ...fresh, status: "typo" }]),
    json([{ ...fresh, extra: true }]),
  ])
    assert.throws(() => parseBackup(bad));
});
test("merge preserves existing edits, order and unique IDs", () => {
  const incoming = [{ ...tasks[0], title: "Do not overwrite" }, fresh];
  assert.deepEqual(mergeBackup(tasks, incoming), [...tasks, fresh]);
  assert.deepEqual(mergeBackup(tasks, tasks), tasks);
});
test("enforces 500 on incoming and merged boards", () => {
  const full = Array.from({ length: 500 }, (_, i) => ({
    ...fresh,
    id: String(i),
  }));
  assert.equal(parseBackup(json(full)).length, 500);
  assert.throws(() => parseBackup(json([...full, fresh])));
  assert.equal(tasksSchema.safeParse(mergeBackup(full, tasks)).success, false);
});
test("batch changes only selected tasks and retains other fields", () => {
  const ids = new Set([tasks[1].id, tasks[4].id]);
  const changes = {
    due: "",
    priority: "Alta",
    tag: "Docs",
    status: "Em revisão",
  };
  const next = patchTasks(tasks, ids, changes);
  assert.deepEqual(
    next,
    tasks.map((t) => (ids.has(t.id) ? { ...t, ...changes } : t)),
  );
  assert.equal(next[0], tasks[0]);
  assert.notEqual(tasks[1].due, "");
  assert.deepEqual(tasksSchema.parse(next), next);
});
test("undo and redo restore a complete board including its order", () => {
  const updated = [fresh, ...tasks];
  const h = nextHistory({ undo: [], redo: [] }, tasks, "edit");
  assert.deepEqual(h.undo.at(-1), tasks);
  const back = nextHistory(h, updated, "undo");
  assert.deepEqual(back.redo.at(-1), updated);
  assert.deepEqual(nextHistory(back, tasks, "redo"), h);
  assert.deepEqual(nextHistory(back, tasks, "edit").redo, []);
});
test("history retains the latest 20 successful edits", () => {
  let h = { undo: [], redo: [] };
  for (let i = 0; i < 30; i++)
    h = nextHistory(h, [{ ...fresh, title: String(i) }], "edit");
  assert.equal(h.undo.length, 20);
  assert.equal(h.undo[0][0].title, "10");
});
