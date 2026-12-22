import { build } from "vite";
import tailwindcss from "@tailwindcss/vite";

// The standalone HTML guides are served from public/ without a router.
// Rebuild their shared controls before Vite copies assets into the deployment.
export async function buildGuideNav() {
  await build({
    configFile: false,
    publicDir: false,
    resolve: { tsconfigPaths: true },
    plugins: [tailwindcss()],
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      lib: { entry: "src/guide-entry.tsx", name:"MjbNavigation", formats:["iife"], fileName:()=>"nav.js" },
      outDir: "public/mjb-ui",
      emptyOutDir: false,
      copyPublicDir: false,
      target:"es2022",
      minify:true
    }
  });
}
