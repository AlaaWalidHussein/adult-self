// Runs only for requests that match no built file and are not page navigations
// (navigations get index.html from the static assets SPA handling).
// A script or style from an older version must be a real 404: answering with
// index.html left visitors on a blank page, and browsers stored it for a year.
export default {
  fetch(request, env) {
    if (new URL(request.url).pathname.startsWith('/assets/')) {
      return new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store', 'Content-Type': 'text/plain', 'X-Content-Type-Options': 'nosniff'}});
    }
    return env.ASSETS.fetch(request);
  }
};
