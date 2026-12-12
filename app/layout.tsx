import "./style.css";
export const metadata = {
  title: "DevBoard · Kanban",
  description: "Organize tarefas, prioridades e entregas em um quadro Kanban.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
