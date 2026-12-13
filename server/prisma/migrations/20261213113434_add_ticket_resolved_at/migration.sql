-- AlterTable
ALTER TABLE `tickets` ADD COLUMN `resolved_at` DATETIME(3) NULL;

-- Backfill from status history: the first move into resolved/closed after the
-- ticket was last reopened. Tickets with no such history stay NULL (the admin
-- panel then shows a neutral "Done" instead of guessing Met/Missed).
UPDATE `tickets` t
SET t.`resolved_at` = (
  SELECT MIN(h.`created_at`)
  FROM `ticket_history` h
  WHERE h.`ticket_id` = t.`id`
    AND h.`field` = 'status'
    AND h.`new_value` IN ('resolved', 'closed')
    AND h.`created_at` > COALESCE((
      SELECT MAX(h2.`created_at`)
      FROM `ticket_history` h2
      WHERE h2.`ticket_id` = t.`id`
        AND h2.`field` = 'status'
        AND h2.`new_value` IN ('open', 'in_progress')
    ), '1970-01-01')
)
WHERE t.`status` IN ('resolved', 'closed');
