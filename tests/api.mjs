import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const url = "http://127.0.0.1:5191/api/board";
const read = async () => (await fetch(url)).json();
const save = (board, headers = {}) =>
  fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-DevBoard": "1",
      ...headers,
    },
    body: JSON.stringify(board),
  });
const initial = await read();
const task = {
  id: randomUUID(),
  title: "Integration test",
  description: "",
  priority: "Média",
  tag: "Geral",
  status: "A fazer",
  due: "",
};
const payload = { ...initial, tasks: [...initial.tasks, task] };
assert.equal((await save(payload, { "X-DevBoard": "" })).status, 403);
assert.equal(
  (await save({ ...initial, tasks: [{ ...task, title: "" }] })).status,
  400,
);
const response = await save(payload);
assert.equal(response.status, 200);
const next = await response.json();
try {
  assert.equal((await read()).tasks.at(-1).id, task.id);
  assert.equal((await save(initial)).status, 409);
} finally {
  assert.equal((await save({ ...next, tasks: initial.tasks })).status, 200);
}
assert.deepEqual((await read()).tasks, initial.tasks);
console.log("Persistence, validation and conflicts passed");
