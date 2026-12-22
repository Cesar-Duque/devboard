"use client";
import { useEffect, useRef, useState } from "react";
import {
  Columns3,
  Plus,
  Search,
  CalendarDays,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Archive,
  Undo2,
  Redo2,
  ListChecks,
  Pencil,
  CheckCircle2,
  Database,
  Monitor,
  Ellipsis,
  X,
  Trash2,
  Clock3,
  GripVertical,
} from "lucide-react";
import {
  columns,
  priorities,
  tags,
  initialBoard,
  matches,
  move,
  snapshot,
  today,
  nextHistory,
  type History,
  type Step,
  type Task,
  type Board,
} from "../lib/board";

import { Backup, Batch } from "./Operations";
const demo = process.env.NEXT_PUBLIC_DEMO === "1";
const storageKey = "devboard-v1";
function readBrowser() {
  const raw = localStorage.getItem(storageKey);
  if (raw) return snapshot.parse(JSON.parse(raw));
  const board = initialBoard();
  localStorage.setItem(storageKey, JSON.stringify(board));
  return board;
}
function formatDate(value: string) {
  return new Date(value + "T12:00:00")
    .toLocaleDateString("pt-BR", { day: "numeric", month: "short" })
    .replace(" de ", " ")
    .replace(".", "");
}
export default function Home() {
  const [board, setBoard] = useState<Board>();
  const [query, search] = useState(""),
    [priority, filter] = useState(""),
    [tag, category] = useState("");
  const [draft, edit] = useState<Task>(),
    [deleting, confirmDelete] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [notice, tell] = useState("");
  const [target, highlight] = useState(""),
    [drag, dragging] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const time = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [history, remember] = useState<History>({ undo: [], redo: [] });
  const [operation, panel] = useState<"backup" | "batch" | null>(null);
  const [selecting, selectMode] = useState(false);
  const [selected, select] = useState(new Set<string>());
  const saving = useRef(false);
  function exitSelection() {
    selectMode(false);
    select(new Set());
  }
  function cancel() {
    panel(null);
    fail("");
  }
  function toggle(id: string) {
    select((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
  const tasks = board?.tasks ?? [];
  const done = tasks.filter((t) => t.status === columns[3]).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const visible = tasks.filter((t) => matches(t, query, priority, tag));
  const filtered = Boolean(priority || tag || query);
  const exists = tasks.some((t) => t.id === draft?.id);
  function clear() {
    select(new Set());
    search("");
    filter("");
    category("");
  }
  function notify(text: string) {
    clearTimeout(time.current);
    tell(text);
    time.current = setTimeout(() => tell(""), 2800);
  }
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const value = demo
          ? readBrowser()
          : snapshot.parse(
              await (await fetch("/api/board", { cache: "no-store" })).json(),
            );
        if (active) setBoard(value);
      } catch {
        if (active)
          fail(
            demo
              ? "Armazenamento local indisponível. Confira as permissões do navegador."
              : "Não foi possível abrir o quadro. Confira o banco e recarregue a página.",
          );
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(time.current);
    };
  }, []);
  function open(task?: Task, status: Task["status"] = columns[0]) {
    if (busy || !board || selecting) return;
    fail("");
    confirmDelete(false);
    edit(
      task ?? {
        id: crypto.randomUUID(),
        title: "",
        description: "",
        priority: "Média",
        status,
        tag: "Geral",
        due: "",
      },
    );
    dialog.current?.showModal();
  }
  function close() {
    dialog.current?.close();
    edit(undefined);
    confirmDelete(false);
  }
  async function save(rows: Task[], message: string, step: Step = "edit") {
    if (!board || busy || saving.current) return;
    saving.current = true;
    setBusy(true);
    fail("");
    try {
      const payload = snapshot.parse({ version: board.version, tasks: rows });
      let next: Board;
      if (demo) {
        if (readBrowser().version !== board.version) throw Error("conflict");
        next = { tasks: payload.tasks, version: payload.version + 1 };
        localStorage.setItem(storageKey, JSON.stringify(next));
      } else {
        const res = await fetch("/api/board", {
          method: "PUT",
          headers: { "Content-Type": "application/json", "X-DevBoard": "1" },
          body: JSON.stringify(payload),
        });
        if (res.status === 409) throw Error("conflict");
        if (!res.ok) throw Error();
        next = snapshot.parse(await res.json());
      }
      remember((old) => nextHistory(old, board.tasks, step));
      setBoard(next);
      if (operation || step !== "edit") {
        cancel();
        exitSelection();
        clear();
      }
      if (draft) {
        close();
        clear();
      }
      notify(message);
    } catch (e) {
      fail(
        e instanceof Error && e.message === "conflict"
          ? "O quadro mudou em outra aba. Copie suas edições e recarregue antes de salvar."
          : rows.length > 500
            ? "O limite é de 500 tarefas."
            : "Não foi possível salvar. Os dados anteriores foram mantidos na tela.",
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  function travel(step: "undo" | "redo") {
    const previous = history[step].at(-1);
    if (previous && !busy && !draft && !operation && !selecting)
      void save(
        previous,
        step === "undo" ? "Ação desfeita" : "Ação refeita",
        step,
      );
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.repeat ||
        e.defaultPrevented ||
        draft ||
        operation ||
        selecting ||
        busy
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input,textarea,select,[contenteditable]")
      )
        return;
      const key = e.key.toLowerCase();
      if (key === "z" || key === "y") {
        e.preventDefault();
        travel(key === "y" || e.shiftKey ? "redo" : "undo");
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  function change(id: string, status: Task["status"], before?: string) {
    const next = move(tasks, id, status, before);
    if (next !== tasks) save(next, "Tarefa movida");
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" }),
    );
    link.download = "devboard-" + today() + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const warning = error && (
    <div className="warning" role="alert">
      {error}{" "}
      <button type="button" onClick={() => location.reload()}>
        Recarregar
      </button>
    </div>
  );
  const props = { tasks, busy, cancel, commit: save, warning };
  return (
    <>
      <header>
        <div className="wrap top">
          <div className="logo">
            <i>
              <Columns3 />
            </i>
            DevBoard <span className="version">2.0</span>
          </div>
          <span className="source">
            {demo ? <Monitor /> : <Database />}
            {demo ? "Neste navegador" : "PostgreSQL local"}
          </span>
          <a href="https://github.com/Cesar-Duque/devboard">
            GitHub <ArrowUpRight />
          </a>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <small className="kicker">ESPAÇO DE TRABALHO</small>
            <h1>Quadro de projetos</h1>
          </div>
          <div className="boardActions">
            <div className="history">
              <button
                aria-label="Desfazer"
                title="Desfazer (Ctrl+Z)"
                disabled={!history.undo.length || busy || selecting}
                onClick={() => travel("undo")}
              >
                <Undo2 />
              </button>
              <button
                aria-label="Refazer"
                title="Refazer (Ctrl+Shift+Z)"
                disabled={!history.redo.length || busy || selecting}
                onClick={() => travel("redo")}
              >
                <Redo2 />
              </button>
            </div>
            <button
              className="primary"
              disabled={!board || busy || selecting}
              onClick={() => open()}
            >
              <Plus />
              Nova tarefa
            </button>
          </div>
        </div>
        <div className="progress">
          <CheckCircle2 />
          <span>
            {done} de {tasks.length} concluídas
          </span>
          <progress max={100} value={percent} aria-label="Progresso" />
          <b>{percent}%</b>
        </div>
        <div className="tools">
          <label className="search">
            <Search />
            <input
              aria-label="Buscar tarefas"
              placeholder="Buscar tarefas..."
              value={query}
              onChange={(e) => {
                select(new Set());
                search(e.target.value);
              }}
            />
            {query && (
              <button
                aria-label="Limpar busca"
                onClick={() => {
                  select(new Set());
                  search("");
                }}
              >
                <X />
              </button>
            )}
          </label>
          <select
            aria-label="Filtrar prioridade"
            value={priority}
            onChange={(e) => {
              select(new Set());
              filter(e.target.value);
            }}
          >
            <option value="">Prioridade</option>
            {priorities.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar categoria"
            value={tag}
            onChange={(e) => {
              select(new Set());
              category(e.target.value);
            }}
          >
            <option value="">Categoria</option>
            {tags.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {filtered && (
            <button className="reset" onClick={clear}>
              Limpar filtros
            </button>
          )}
          <div className="toolActions">
            <button
              className="export"
              aria-pressed={selecting}
              disabled={!board || busy || (!selecting && !visible.length)}
              onClick={() => (selecting ? exitSelection() : selectMode(true))}
            >
              <ListChecks />
              {selecting ? "Sair da seleção" : "Selecionar"}
            </button>
            <button
              className="export"
              disabled={!board || busy || selecting}
              onClick={() => {
                fail("");
                panel("backup");
              }}
            >
              <Archive />
              Backup
            </button>
          </div>
        </div>
        {selecting && (
          <div className="selection">
            <label>
              <input
                type="checkbox"
                checked={!!visible.length && visible.length === selected.size}
                onChange={(e) =>
                  select(
                    new Set(e.target.checked ? visible.map((t) => t.id) : []),
                  )
                }
              />
              Todas as visíveis ({visible.length})
            </label>
            <span aria-live="polite">{selected.size} selecionadas</span>
            <button
              className="primary"
              disabled={!selected.size || busy}
              onClick={() => {
                fail("");
                panel("batch");
              }}
            >
              <Pencil />
              Editar seleção
            </button>
            <button aria-label="Cancelar seleção" onClick={exitSelection}>
              <X />
            </button>
          </div>
        )}
        {operation === "backup" && <Backup {...props} download={download} />}
        {operation === "batch" && <Batch {...props} ids={selected} />}
        {!draft && !operation && warning}
        {!board && !error && <p role="status">Carregando quadro…</p>}
        {board && (
          <div className="board">
            {columns.map((status, i) => {
              const group = visible.filter((t) => t.status === status);
              return (
                <section
                  key={status}
                  className={
                    "column col" + i + (target === status ? " over" : "")
                  }
                  onDragOver={(e) => {
                    if (drag) {
                      e.preventDefault();
                      highlight(status);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag) change(drag, status);
                    highlight("");
                    dragging("");
                  }}
                >
                  <div className="columnTitle">
                    <span className="dot" />
                    <h2>{status}</h2>
                    <span className="num">{group.length}</span>
                    <button
                      hidden={selecting}
                      aria-label={"Adicionar em " + status}
                      onClick={() => open(undefined, status)}
                    >
                      <Plus />
                    </button>
                  </div>
                  {group.map((t) => {
                    const late = t.due && t.due < today() && i !== 3;
                    return (
                      <article
                        key={t.id}
                        draggable={!busy && !selecting}
                        className={
                          selected.has(t.id)
                            ? "picked"
                            : drag === t.id
                              ? "drag"
                              : ""
                        }
                        onDragStart={(e) => {
                          dragging(t.id);
                          e.dataTransfer.setData("text/plain", t.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          dragging("");
                          highlight("");
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (drag) change(drag, status, t.id);
                          dragging("");
                          highlight("");
                        }}
                      >
                        <div className="cardHead">
                          {selecting && (
                            <input
                              type="checkbox"
                              checked={selected.has(t.id)}
                              aria-label={"Selecionar " + t.title}
                              onChange={() => toggle(t.id)}
                            />
                          )}
                          <span className={"tag tag" + tags.indexOf(t.tag)}>
                            {t.tag}
                          </span>
                          <span
                            className={
                              "priority level" + priorities.indexOf(t.priority)
                            }
                          >
                            {t.priority}
                          </span>
                          <button
                            hidden={selecting}
                            aria-label={"Editar " + t.title}
                            onClick={() => open(t)}
                          >
                            <Ellipsis />
                          </button>
                        </div>
                        <button
                          className="content"
                          onClick={() => (selecting ? toggle(t.id) : open(t))}
                        >
                          <strong>{t.title}</strong>
                          {t.description && <span>{t.description}</span>}
                        </button>
                        <div className="cardFoot">
                          <span className={late ? "late" : ""}>
                            {late ? <Clock3 /> : <CalendarDays />}
                            {t.due ? formatDate(t.due) : "Sem prazo"}
                          </span>
                          {!selecting && i > 0 && (
                            <button
                              title={columns[i - 1]}
                              aria-label={"Voltar " + t.title}
                              disabled={busy}
                              onClick={() => change(t.id, columns[i - 1])}
                            >
                              <ArrowLeft />
                            </button>
                          )}
                          {!selecting && i < 3 && (
                            <button
                              title={columns[i + 1]}
                              aria-label={"Avançar " + t.title}
                              disabled={busy}
                              onClick={() => change(t.id, columns[i + 1])}
                            >
                              <ArrowRight />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                  {!group.length && (
                    <p className="empty">
                      {filtered ? "Sem resultados" : "Nenhuma tarefa"}
                    </p>
                  )}
                  <button
                    hidden={selecting}
                    className="add"
                    onClick={() => open(undefined, status)}
                  >
                    <Plus />
                    Adicionar tarefa
                  </button>
                </section>
              );
            })}
          </div>
        )}
        <footer>
          <GripVertical />
          {selecting
            ? "Alterar os filtros limpa a seleção."
            : "Arraste os cartões ou use as setas para mover tarefas."}{" "}
          {demo
            ? "Os dados ficam neste navegador."
            : "Os dados ficam no banco local."}
        </footer>
      </main>
      <dialog
        ref={dialog}
        aria-labelledby="form-title"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) close();
        }}
      >
        {draft && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.title.trim() || deleting) return;
              save(
                exists
                  ? tasks.map((t) => (t.id === draft.id ? draft : t))
                  : [draft, ...tasks],
                exists ? "Tarefa atualizada" : "Tarefa criada",
              );
            }}
          >
            <div className="formTitle">
              <h2 id="form-title">
                {exists ? "Editar tarefa" : "Nova tarefa"}
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={close}
                aria-label="Fechar"
              >
                <X />
              </button>
            </div>
            {warning}
            <label>
              Título
              <input
                autoFocus
                required
                maxLength={120}
                value={draft.title}
                onChange={(e) => edit({ ...draft, title: e.target.value })}
                placeholder="O que precisa ser feito?"
              />
            </label>
            <label>
              Descrição
              <textarea
                maxLength={2000}
                rows={4}
                value={draft.description}
                onChange={(e) =>
                  edit({ ...draft, description: e.target.value })
                }
              />
            </label>
            <div className="pairs">
              <label>
                Etapa
                <select
                  value={draft.status}
                  onChange={(e) =>
                    edit({ ...draft, status: e.target.value as Task["status"] })
                  }
                >
                  {columns.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Prioridade
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      priority: e.target.value as Task["priority"],
                    })
                  }
                >
                  {priorities.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Categoria
                <select
                  value={draft.tag}
                  onChange={(e) =>
                    edit({ ...draft, tag: e.target.value as Task["tag"] })
                  }
                >
                  {tags.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Prazo
                <input
                  type="date"
                  value={draft.due}
                  onChange={(e) => edit({ ...draft, due: e.target.value })}
                />
              </label>
            </div>
            {deleting ? (
              <div className="actions">
                <span>Excluir esta tarefa?</span>
                <button type="button" onClick={() => confirmDelete(false)}>
                  Cancelar
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  type="button"
                  onClick={() =>
                    save(
                      tasks.filter((t) => t.id !== draft.id),
                      "Tarefa excluída",
                    )
                  }
                >
                  Confirmar exclusão
                </button>
              </div>
            ) : (
              <div className="actions">
                {exists && (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => confirmDelete(true)}
                  >
                    <Trash2 />
                    Excluir
                  </button>
                )}
                <button type="button" disabled={busy} onClick={close}>
                  Cancelar
                </button>
                <button
                  className="primary"
                  type="submit"
                  disabled={busy || !draft.title.trim()}
                >
                  {busy ? "Salvando…" : exists ? "Salvar" : "Criar tarefa"}
                </button>
              </div>
            )}
          </form>
        )}
      </dialog>
      {notice && (
        <aside role="status">
          <CheckCircle2 />
          {notice}
        </aside>
      )}
    </>
  );
}
