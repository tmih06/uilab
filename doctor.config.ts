import { defineConfig } from "react-doctor/api";

export default defineConfig({
  ignore: {
    files: ["dist/**", "dist-server/**", ".swarm/**", "public/r/**"],
  },
});
