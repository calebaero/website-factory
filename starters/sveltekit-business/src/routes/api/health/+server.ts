import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
  return new Response(
    JSON.stringify({
      ok: true,
      features: locals.features,
      adapters: {
        data: locals.adapters.data.kind,
        auth: locals.adapters.auth.kind,
        storage: locals.adapters.storage.kind,
        payments: locals.adapters.payments.kind
      }
    }),
    { headers: { 'content-type': 'application/json' } }
  );
};
