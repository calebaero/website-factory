/**
 * Contact page loader + form action.
 *
 * The page renders a progressively enhanced inquiry form. The default form
 * action runs server-side: it validates spam inputs, zod-parses the
 * payload, and dispatches to `locals.adapters.data.createInquiry`.
 *
 *   - Accept: application/json  → respond with structured InquiryResult
 *   - Otherwise                  → fall through to SvelteKit's form response
 *                                  (the client re-renders with form state)
 */

import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { buildSeo } from '$lib/seo';
import { validateSpamInputs, type InquiryResult } from '$lib/forms';
import { InquiryInputSchema } from '$domain/models';

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.features.inquiries) throw error(404);

  return {
    seo: buildSeo({
      site: locals.site,
      siteUrl: new URL(url.origin),
      pathname: '/contact',
      title: 'Contact',
      description: `Get in touch with ${locals.site.business.name}.`
    })
  };
};

function json(status: number, payload: InquiryResult): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

async function hashIp(ip: string | null): Promise<string | undefined> {
  if (!ip) return undefined;
  const data = new TextEncoder().encode(ip);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

export const actions: Actions = {
  default: async ({ request, locals, getClientAddress }) => {
    if (!locals.features.inquiries) throw error(404);

    const wantsJson = request.headers.get('accept')?.includes('application/json') ?? false;
    const formData = await request.formData();

    const spamReason = validateSpamInputs(formData);
    if (spamReason) {
      const res: InquiryResult = {
        ok: false,
        reason: spamReason,
        message: "We couldn't accept that submission. Please try again."
      };
      return wantsJson ? json(400, res) : fail(400, res);
    }

    const parsed = InquiryInputSchema.safeParse({
      name: formData.get('name') ?? '',
      email: formData.get('email') ?? '',
      phone: formData.get('phone') ?? '',
      subject: formData.get('subject') ?? '',
      message: formData.get('message') ?? '',
      source: formData.get('source') ?? undefined,
      sourceId: formData.get('sourceId') ?? undefined
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const res: InquiryResult = {
        ok: false,
        reason: 'validation-error',
        message: firstIssue?.message ?? 'Some fields need attention.'
      };
      return wantsJson ? json(400, res) : fail(400, res);
    }

    if (!locals.adapters.data.isConfigured) {
      const res: InquiryResult = {
        ok: false,
        reason: 'adapter-not-configured',
        message:
          'The contact form is not yet connected to a backend. Configure Supabase (or another data adapter) to store inquiries.'
      };
      return wantsJson ? json(503, res) : fail(503, res);
    }

    try {
      const userAgent = request.headers.get('user-agent') ?? undefined;
      const ipHash = await hashIp(getClientAddress());
      await locals.adapters.data.createInquiry(parsed.data, { userAgent, ipHash });

      const res: InquiryResult = {
        ok: true,
        message: 'Thanks — we received your message.'
      };
      return wantsJson ? json(200, res) : res;
    } catch (err) {
      const res: InquiryResult = {
        ok: false,
        reason: 'adapter-error',
        message:
          err instanceof Error
            ? err.message
            : "Something went wrong saving your message. Please try again."
      };
      return wantsJson ? json(500, res) : fail(500, res);
    }
  }
};
