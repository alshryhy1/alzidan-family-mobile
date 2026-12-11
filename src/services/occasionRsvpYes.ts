import { classifyPublicRpcError, callPublicRpc } from './supabase';
import { fetchOccasionInbox } from './occasionInteractions';
import { visibleRsvpName, type OccasionRsvpYes } from '../utils/pulseTodayRsvp';

type RsvpYesRow = {
  occasion_id?: number | string;
  sender_name?: string | null;
};

function emptyMap(): Record<string, OccasionRsvpYes> {
  return {};
}

function pushName(bucket: OccasionRsvpYes, raw?: string | null) {
  const name = visibleRsvpName(raw);
  if (!name) return;
  if (!bucket.names.includes(name)) bucket.names.push(name);
  bucket.count = Math.max(bucket.count, bucket.names.length);
}

/**
 * Names of people who said حاضر on the given occasions.
 * Fail-open: missing RPC or network → empty names, never blocks Pulse.
 */
export async function loadOccasionRsvpYes(
  ids: Array<number | string>,
  hostPhone?: string | null,
): Promise<Record<string, OccasionRsvpYes>> {
  const wanted = ids.map((id) => String(id).trim()).filter(Boolean);
  const out = emptyMap();
  if (!wanted.length) return out;
  for (const id of wanted) out[id] = { names: [], count: 0 };

  try {
    const numeric = wanted.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0);
    const rows = await callPublicRpc<RsvpYesRow[] | { error?: string }>('occasion_rsvp_yes_v1', {
      p_occasion_ids: numeric,
    });
    if (Array.isArray(rows)) {
      for (const row of rows) {
        const id = String(row?.occasion_id ?? '').trim();
        if (!out[id]) continue;
        pushName(out[id], row?.sender_name);
      }
      return out;
    }
  } catch (error) {
    if (classifyPublicRpcError(error) !== 'rpc_missing') {
      // still try host inbox below
    }
  }

  const phone = String(hostPhone || '').trim();
  if (!phone) return out;
  try {
    const inbox = await fetchOccasionInbox(phone);
    for (const item of inbox) {
      const id = String(item.occasion_id ?? '').trim();
      if (!out[id]) continue;
      const typed = Number(item.by_type?.inv_yes);
      if (Number.isFinite(typed) && typed > 0) {
        out[id].count = Math.max(out[id].count, typed);
      }
      for (const message of item.messages || []) {
        if (String(message.interaction_type_key || '') !== 'inv_yes') continue;
        pushName(out[id], message.sender_name);
      }
    }
  } catch {
    // fail-open
  }
  return out;
}
