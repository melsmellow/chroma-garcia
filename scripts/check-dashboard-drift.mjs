import fs from "fs";

const queries = JSON.parse(
  fs.readFileSync(new URL("../observability/logql.json", import.meta.url)),
);
const dashboard = JSON.parse(
  fs.readFileSync(
    new URL("../observability/grafana/dashboards/chroma-garcia.json", import.meta.url),
  ),
);

const exprs = dashboard.panels.map((panel) => panel.targets[0].expr);
const expected = Object.values(queries);

for (const expr of expected) {
  if (!exprs.includes(expr)) {
    console.error(`dashboard is missing query: ${expr}`);
    process.exit(1);
  }
}

if (dashboard.uid !== "chroma-garcia-logs") {
  console.error("dashboard uid changed");
  process.exit(1);
}

const datasource = dashboard.panels[0].datasource;
if (datasource.uid !== "loki" || datasource.type !== "loki") {
  console.error("dashboard is not bound to Loki");
  process.exit(1);
}

console.log("dashboard queries match logql.json");
