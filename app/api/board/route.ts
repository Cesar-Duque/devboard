import { Pool } from "pg";
import { initialBoard, snapshot } from "../../../lib/board";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 4000,
});
const headers = { "Cache-Control": "no-store" };
export const dynamic = "force-dynamic";

export async function GET() {
  await pool.query(
    "CREATE TABLE IF NOT EXISTS board (id int PRIMARY KEY, version int NOT NULL, tasks jsonb NOT NULL)",
  );
  await pool.query("INSERT INTO board VALUES (1,0,$1) ON CONFLICT DO NOTHING", [
    JSON.stringify(initialBoard().tasks),
  ]);
  const result = await pool.query("SELECT version,tasks FROM board WHERE id=1");
  return Response.json(result.rows[0], { headers });
}

export async function PUT(req: Request) {
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    req.headers.get("x-devboard") !== "1"
  )
    return new Response(null, { status: 403 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const body = snapshot.safeParse(await req.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });
  const result = await pool.query(
    "UPDATE board SET tasks=$1,version=version+1 WHERE id=1 AND version=$2 RETURNING version,tasks",
    [JSON.stringify(body.data.tasks), body.data.version],
  );
  if (!result.rowCount) return new Response(null, { status: 409 });
  return Response.json(result.rows[0], { headers });
}
