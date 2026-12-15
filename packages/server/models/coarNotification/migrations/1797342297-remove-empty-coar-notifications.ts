import { type Db } from '@coko/server'

/**
 * A POST to the COAR inbox without a JSON body was recorded as a rejected
 * message with no payload: NULL when there was no body, {} for an empty
 * object (JSON null is removed too, for the same reason). Such a row crashes the COAR inbox page and holds nothing to show or
 * act on, so remove it.
 */
export async function up(db: Db): Promise<void> {
  await db.raw(`
    DELETE FROM coar_notifications
    WHERE payload IS NULL OR payload IN ('null'::jsonb, '{}'::jsonb)
  `)
}

export async function down(): Promise<void> {
  // The removed rows held no payload, so there is nothing to restore
}
