// Which page the address bar points at. We use the part after "#"
// (#/board/T-004), so the server needs no routes for pages, and the same
// links work in the read-only site on GitHub Pages. No DOM here.

export interface Route {
  page: 'board';
  /** The task whose details are open, e.g. "T-004". */
  taskId: string | null;
}

export function parseRoute(hash: string): Route {
  const [page, taskId] = hash.replace(/^#\/?/, '').split('/');
  const isTaskId = taskId !== undefined && /^T-\d{3,}$/.test(taskId);
  if (page === 'board' || page === '' || page === undefined) {
    return { page: 'board', taskId: isTaskId ? taskId : null };
  }
  return { page: 'board', taskId: null };
}

export function routeToHash(route: Route): string {
  return route.taskId === null ? `#/${route.page}` : `#/${route.page}/${route.taskId}`;
}
