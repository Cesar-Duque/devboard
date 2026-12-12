const demo = process.env.NEXT_PUBLIC_DEMO === "1";
export default {
  output: demo ? "export" : "standalone",
  basePath: demo ? "/devboard" : "",
  poweredByHeader: false,
  experimental: { cpus: 2 },
};
