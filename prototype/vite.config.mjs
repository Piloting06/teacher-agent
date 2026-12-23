import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { handleGenerationRequest, handleToolGenerationRequest } from "./worker/index.js";

function localGenerationApi(env) {
  return {
    name: "local-generation-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith("/api/generations/")) {
          next();
          return;
        }

        try {
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          const headers = new Headers();
          for (const [key, value] of Object.entries(request.headers)) {
            if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
            else if (value != null) headers.set(key, value);
          }

          const webRequest = new Request(`http://${request.headers.host}${request.url}`, {
            method: request.method,
            headers,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          });
          const webResponse = request.url.startsWith("/api/generations/tool")
            ? await handleToolGenerationRequest(webRequest, env)
            : await handleGenerationRequest(webRequest, env);
          response.statusCode = webResponse.status;
          webResponse.headers.forEach((value, key) => response.setHeader(key, value));
          response.end(Buffer.from(await webResponse.arrayBuffer()));
        } catch {
          response.statusCode = 500;
          response.setHeader("content-type", "application/json; charset=utf-8");
          response.end(JSON.stringify({ error: "本地生成接口运行失败" }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    build: {
      outDir: "dist/client",
    },
    optimizeDeps: {
      include: ["react", "react-dom/client"],
    },
    server: {
      host: "0.0.0.0",
      allowedHosts: ["terminal.local"],
      warmup: {
        clientFiles: ["./src/main.jsx"],
      },
    },
    plugins: [react(), localGenerationApi(env)],
  };
});
