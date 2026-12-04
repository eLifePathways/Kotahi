import { type Db } from '@coko/server'

/**
 * createNewVersion used to copy the previous version's `published` date onto
 * the new version, so a version still in revision looked published. Clear it.
 *
 * Publishing always stamps a fresh date, so a version whose `published` is
 * exactly the same as an earlier version's in its family (the first version or
 * a sibling) can only have got it by copying. Versions that were really
 * published keep their own, different date. Status isn't used: a first version
 * that was published and then got a revise decision has a real date.
 */
export async function up(db: Db): Promise<void> {
  await db.raw(`
    UPDATE manuscripts AS version
    SET published = NULL
    WHERE version.parent_id IS NOT NULL
      AND version.published IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM manuscripts AS earlier
        WHERE (earlier.id = version.parent_id OR earlier.parent_id = version.parent_id)
          AND earlier.id <> version.id
          AND earlier.created < version.created
          AND earlier.published = version.published
      )
  `)
}

export async function down(): Promise<void> {
  // The copied dates were wrong, so there is nothing to restore
}
