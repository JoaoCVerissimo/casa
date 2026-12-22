import { defineConfig } from 'astro/config';

export default defineConfig({
  // Set `site` to the real domain once there is one: it fills in canonical links.
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
});
