import { z } from "zod";
export const columns = [
  "A fazer",
  "Em andamento",
  "Em revisão",
  "Concluído",
] as const;
export const priorities = ["Alta", "Média", "Baixa"] as const;
export const tags = [
  "Frontend",
  "Backend",
  "Design",
  "Testes",
  "Docs",
  "Infra",
  "Geral",
] as const;
export const schema = z
  .object({
    id: z.string().min(1).max(64),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
    status: z.enum(columns),
    priority: z.enum(priorities),
    tag: z.enum(tags),
    due: z.union([z.literal(""), z.iso.date()]),
  })
  .strict();
export const tasksSchema = z
  .array(schema)
  .max(500)
  .refine((rows) => new Set(rows.map((t) => t.id)).size === rows.length);
export const snapshot = z
  .object({ version: z.number().int().nonnegative(), tasks: tasksSchema })
  .strict();
export type Task = z.infer<typeof schema>;
export type Board = z.infer<typeof snapshot>;
export function today(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function initialBoard(): Board {
  const examples: [string, number, number, number, number, string][] = [
    [
      "Adicionar login com GitHub",
      0,
      0,
      1,
      5,
      "Configurar o fluxo OAuth do GitPulse e testar a revogação de acesso.",
    ],
    [
      "Criar tema escuro",
      0,
      1,
      2,
      9,
      "Revisar o contraste das colunas e dos cartões.",
    ],
    [
      "Documentar a API",
      0,
      2,
      4,
      12,
      "Adicionar exemplos de requisições e respostas.",
    ],
    [
      "Implementar filtros do quadro",
      1,
      0,
      0,
      2,
      "Combinar busca por texto, categoria e prioridade.",
    ],
    [
      "Integrar PostgreSQL",
      1,
      1,
      1,
      4,
      "Preservar os cartões após reiniciar o servidor.",
    ],
    [
      "Validar layout no celular",
      2,
      1,
      3,
      1,
      "Conferir edição por toque e navegação entre as colunas.",
    ],
    [
      "Configurar Docker Compose",
      3,
      0,
      5,
      -2,
      "Subir a aplicação e o banco em uma rede local.",
    ],
    [
      "Definir paleta de cores",
      3,
      2,
      2,
      -3,
      "Definir cores para cada etapa do fluxo.",
    ],
  ];
  return {
    version: 0,
    tasks: examples.map(
      ([title, status, priority, tag, offset, description], i) => {
        const date = new Date();
        date.setDate(date.getDate() + offset);
        return {
          id: "sample-" + i,
          title,
          status: columns[status],
          priority: priorities[priority],
          tag: tags[tag],
          description,
          due: today(date),
        };
      },
    ),
  };
}
export function move(
  tasks: Task[],
  id: string,
  status: Task["status"],
  before?: string,
) {
  const task = tasks.find((t) => t.id === id);
  if (!task || before === id) return tasks;
  const next = tasks.filter((t) => t.id !== id);
  const index = next.findIndex((t) => t.id === before && t.status === status);
  next.splice(index < 0 ? next.length : index, 0, { ...task, status });
  return next;
}
export function matches(t: Task, query: string, priority: string, tag: string) {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  return (
    (!priority || priority === t.priority) &&
    (!tag || tag === t.tag) &&
    normalize(t.title + " " + t.description).includes(normalize(query.trim()))
  );
}

export function parseBackup(text: string) {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw Error("JSON inválido. Escolha um arquivo exportado pelo DevBoard.");
  }
  const result = z.union([tasksSchema, snapshot]).safeParse(data);
  if (!result.success)
    throw Error(
      "Backup inválido. Confira os campos, as datas e os IDs únicos de até 500 tarefas.",
    );
  return Array.isArray(result.data) ? result.data : result.data.tasks;
}

export function mergeBackup(current: Task[], incoming: Task[]) {
  const existing = new Set(current.map((t) => t.id));
  const added = incoming.filter((t) => !existing.has(t.id));
  return [...current, ...added];
}

export type Changes = Partial<
  Pick<Task, "priority" | "status" | "due" | "tag">
>;
export function patchTasks(tasks: Task[], ids: Set<string>, changes: Changes) {
  return tasks.map((t) => (ids.has(t.id) ? { ...t, ...changes } : t));
}

export type History = { undo: Task[][]; redo: Task[][] };
export type Step = "undo" | "redo" | "edit";
export function nextHistory(
  history: History,
  previous: Task[],
  step: Step,
): History {
  const { undo, redo } = history;
  if (step === "undo")
    return { undo: undo.slice(0, -1), redo: [...redo, previous] };
  return {
    undo: [...undo.slice(-19), previous],
    redo: step === "redo" ? redo.slice(0, -1) : [],
  };
}
