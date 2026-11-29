/**
 * A conversation's transcript is a raw back-and-forth of plain text,
 * JSON-stringified tool-use requests, and JSON-stringified tool results
 * all mixed together under role 'user'/'assistant'. This pulls out just
 * enough to make an abandoned-conversation recovery email genuinely
 * useful: the phone number the moment it was given (even if the order
 * was never completed), which product was being discussed, and the most
 * recent thing the customer actually typed.
 */
export function summarizeTranscript(transcript: unknown): {
  phone: string | null;
  productId: string | null;
  lastCustomerMessage: string | null;
} {
  let phone: string | null = null;
  let productId: string | null = null;
  let lastCustomerMessage: string | null = null;

  if (!Array.isArray(transcript)) {
    return { phone, productId, lastCustomerMessage };
  }

  for (const entry of transcript as any[]) {
    if (!entry || typeof entry.content !== 'string') continue;

    if (entry.role === 'assistant') {
      // Either a plain-text reply, or a JSON-stringified array of content
      // blocks (text + tool_use) - only the latter can contain tool calls.
      try {
        const blocks = JSON.parse(entry.content);
        if (Array.isArray(blocks)) {
          for (const block of blocks) {
            if (block?.type === 'tool_use') {
              if (block.name === 'check_returning_customer' && block.input?.phone) {
                phone = block.input.phone;
              }
              if ((block.name === 'propose_price' || block.name === 'confirm_order') && block.input?.productId) {
                productId = block.input.productId;
              }
            }
          }
        }
      } catch {
        // Plain text reply - nothing to extract here.
      }
      continue;
    }

    if (entry.role === 'user') {
      // Either real customer text, or a JSON-stringified array of tool
      // results (never real customer words) - skip the latter.
      try {
        const parsed = JSON.parse(entry.content);
        if (Array.isArray(parsed)) {
          continue; // tool results, not a real message
        }
      } catch {
        // Not valid JSON - this is a real customer message.
        lastCustomerMessage = entry.content;
      }
    }
  }

  return { phone, productId, lastCustomerMessage };
}
