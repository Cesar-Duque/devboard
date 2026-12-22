import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, FileJson, Upload, Download } from "lucide-react";
import {
  columns,
  priorities,
  tags,
  parseBackup,
  mergeBackup,
  patchTasks,
  type Changes,
  type Task,
} from "../lib/board";

type Props = {
  tasks: Task[];
  busy: boolean;
  cancel: () => void;
  commit: (tasks: Task[], message: string) => void;
  warning: ReactNode;
};
function Modal({
  title,
  busy,
  cancel,
  children,
}: {
  title: string;
  busy: boolean;
  cancel: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="operation-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) cancel();
      }}
    >
      <div className="formTitle">
        <h2 id="operation-title">{title}</h2>
        <button disabled={busy} onClick={cancel} aria-label="Fechar">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Backup({
  tasks,
  busy,
  cancel,
  commit,
  warning,
  download,
}: Props & { download: () => void }) {
  const [file, set] = useState<{ name: string; tasks: Task[] }>();
  const [reading, wait] = useState(false);
  const [error, fail] = useState("");
  const [replace, choose] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function read(f: File) {
    set(undefined);
    fail("");
    choose(false);
    wait(true);
    try {
      if (f.size > 8 * 1024 * 1024) throw Error("Arquivo acima de 8 MB.");
      const text = await f.text().catch(() => {
        throw Error("Não foi possível ler este arquivo.");
      });
      set({ name: f.name, tasks: parseBackup(text) });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const merged = file ? mergeBackup(tasks, file.tasks) : tasks;
  const count = merged.length - tasks.length;
  const next = replace && file ? file.tasks : merged;
  return (
    <Modal title="Backup do quadro" busy={busy} cancel={cancel}>
      <div className="operation">
        <button className="backupOption" onClick={download}>
          <Download />
          <span>
            Exportar JSON
            <small>Salvar todas as tarefas do quadro ({tasks.length})</small>
          </span>
        </button>
        <input
          hidden
          type="file"
          accept=".json,application/json"
          ref={input}
          onChange={(e) => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (selected) void read(selected);
          }}
        />
        <button
          disabled={busy || reading}
          className="backupOption"
          onClick={() => input.current?.click()}
        >
          <Upload />
          <span>
            {reading ? "Lendo…" : "Importar JSON"}
            <small>Escolher um backup do DevBoard de até 8 MB</small>
          </span>
        </button>
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
        {file && (
          <>
            <div className="summary">
              <FileJson />
              <b>{file.name}</b> · {file.tasks.length} tarefas
            </div>
            <fieldset disabled={busy}>
              <legend>Como importar?</legend>
              <label>
                <input
                  type="radio"
                  name="import"
                  checked={!replace}
                  onChange={() => choose(false)}
                />
                Adicionar apenas novas ({count})
              </label>
              <label>
                <input
                  type="radio"
                  name="import"
                  checked={replace}
                  onChange={() => choose(true)}
                />
                Substituir o quadro inteiro
              </label>
            </fieldset>
            <p
              className={replace || next.length > 500 ? "warning" : "hint"}
              role="status"
            >
              {replace
                ? "As " +
                  tasks.length +
                  " tarefas atuais serão substituídas pelas " +
                  file.tasks.length +
                  " do arquivo. Você pode desfazer antes de recarregar."
                : next.length > 500
                  ? "O quadro passaria de 500 tarefas. Reduza o arquivo ou revise a opção de substituição."
                  : file.tasks.length -
                    count +
                    " IDs já existentes serão ignorados. Total após importar: " +
                    next.length +
                    "."}
            </p>
            {warning}
            <div className="actions">
              <button disabled={busy} onClick={cancel}>
                Cancelar
              </button>
              <button
                className="primary"
                disabled={busy || next.length > 500 || (!replace && !count)}
                onClick={() => commit(next, "Backup importado")}
              >
                {replace ? "Confirmar substituição" : "Adicionar tarefas"}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

export function Batch({
  tasks,
  busy,
  cancel,
  commit,
  warning,
  ids,
}: Props & { ids: Set<string> }) {
  const [patch, set] = useState<Changes>({});
  const [remove, mark] = useState(false);
  const updated = patchTasks(tasks, ids, patch);
  const changed = updated.filter((t, i) =>
    Object.keys(patch).some(
      (k) => t[k as keyof Changes] !== tasks[i][k as keyof Changes],
    ),
  ).length;
  return (
    <Modal
      title={"Editar seleção (" + ids.size + ")"}
      busy={busy}
      cancel={cancel}
    >
      <form
        className="operation"
        onSubmit={(e) => {
          e.preventDefault();
          if (changed)
            commit(
              updated,
              changed === 1
                ? "1 tarefa atualizada"
                : changed + " tarefas atualizadas",
            );
        }}
      >
        <p className="hint">Somente os campos escolhidos serão alterados.</p>
        <div className="pairs">
          {(
            [
              ["status", "Etapa", columns],
              ["priority", "Prioridade", priorities],
              ["tag", "Categoria", tags],
            ] as const
          ).map(([key, title, choices]) => (
            <label key={key}>
              {title}
              <select
                value={patch[key] ?? ""}
                onChange={(e) => {
                  const next = { ...patch };
                  if (e.target.value)
                    Object.assign(next, { [key]: e.target.value });
                  else delete next[key];
                  set(next);
                }}
              >
                <option value="">Manter atual</option>
                {choices.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Prazo
            <input
              type="date"
              disabled={remove}
              value={patch.due ?? ""}
              onChange={(e) => {
                const next = { ...patch };
                if (e.target.value) next.due = e.target.value;
                else delete next.due;
                set(next);
              }}
            />
          </label>
        </div>
        <label className="removeDate">
          <input
            type="checkbox"
            checked={remove}
            onChange={(e) => {
              mark(e.target.checked);
              const next = { ...patch };
              if (e.target.checked) next.due = "";
              else delete next.due;
              set(next);
            }}
          />
          Remover prazos
        </label>
        {warning}
        <div className="actions">
          <button disabled={busy} type="button" onClick={cancel}>
            Cancelar
          </button>
          <button className="primary" disabled={!changed || busy}>
            Aplicar alterações ({changed})
          </button>
        </div>
      </form>
    </Modal>
  );
}
