import test from "node:test";
import assert from "node:assert/strict";
import {
  initialBoard,
  move,
  columns,
  matches,
  snapshot,
  today,
} from "../lib/board.ts";
const board = initialBoard(),
  tasks = board.tasks;
test("sample board is valid", () =>
  assert.deepEqual(snapshot.parse(board), board));
test("move preserves all tasks", () => {
  const result = move(tasks, tasks[0].id, columns[3]);
  assert.equal(result.length, tasks.length);
  assert.equal(result.at(-1).status, columns[3]);
  assert.equal(tasks[0].status, columns[0]);
});
test("drop inserts before target", () =>
  assert.equal(
    move(tasks, tasks[1].id, columns[0], tasks[0].id)[0].id,
    tasks[1].id,
  ));
test("unknown id cannot remove cards", () =>
  assert.equal(move(tasks, "missing", columns[2]), tasks));
test("accent-insensitive text search", () =>
  assert.ok(
    matches(tasks[2], "DOCUMENTAR A API", "", "Docs") &&
      matches(tasks[2], "requisicoes", "", ""),
  ));
test("filters intersect", () =>
  assert.equal(matches(tasks[1], "", "Alta", "Design"), false));
test("duplicates rejected", () =>
  assert.equal(
    snapshot.safeParse({ version: 0, tasks: [tasks[0], tasks[0]] }).success,
    false,
  ));
test("invalid dates and blank titles rejected", () => {
  for (const patch of [
    { due: "2025-02-30" },
    { title: "  " },
    { priority: "other" },
  ])
    assert.equal(
      snapshot.safeParse({ version: 0, tasks: [{ ...tasks[0], ...patch }] })
        .success,
      false,
    );
});
test("uses local calendar date", () =>
  assert.equal(today(new Date(2026, 0, 2)), "2026-01-02"));
