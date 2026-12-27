import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {cmsAdminApi} from "./server/vite-admin-api.mjs";

export default defineConfig({
  plugins:[react(),cmsAdminApi()],
  server:{host:"localhost",port:5173,strictPort:true}
});
