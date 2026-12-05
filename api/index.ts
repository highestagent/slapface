import { createApp } from '../src/server/app';

const app = createApp();

export default {
  fetch(request: Request): Response | Promise<Response> {
    return app.fetch(request);
  },
};
