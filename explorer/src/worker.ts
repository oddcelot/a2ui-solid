/**
 * The Cloudflare Worker: Solid's request handler, which serves the agent's
 * server function (`./agent.ts`). Static files, including the prerendered
 * page, are served from the Worker's assets before a request reaches it.
 */
// handleRequest is also what Solid calls at build time to prerender the page.
export {default, handleRequest} from 'virtual:solid-ssr-handler';
