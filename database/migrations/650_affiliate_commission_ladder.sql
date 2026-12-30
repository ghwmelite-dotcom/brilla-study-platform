-- First qualifying payments use the current tier. Preserve all ledger rows.
-- Only switch the complete previous ladder. Fresh seeds already have the new rates.
UPDATE affiliate_tiers
SET commission_rate = CASE id
  WHEN 'tier_scout' THEN 0.20
  WHEN 'tier_champion' THEN 0.25
  WHEN 'tier_ambassador' THEN 0.30
  WHEN 'tier_legend' THEN 0.35
  WHEN 'tier_elite' THEN 0.40
  ELSE commission_rate
END
WHERE id IN ('tier_scout','tier_champion','tier_ambassador','tier_legend','tier_elite')
  AND (SELECT COUNT(*) FROM affiliate_tiers WHERE
    (id = 'tier_scout' AND commission_rate = 0.25) OR
    (id = 'tier_champion' AND commission_rate = 0.30) OR
    (id = 'tier_ambassador' AND commission_rate = 0.40) OR
    (id = 'tier_legend' AND commission_rate = 0.50) OR
    (id = 'tier_elite' AND commission_rate = 0.50)  ) = 5;
