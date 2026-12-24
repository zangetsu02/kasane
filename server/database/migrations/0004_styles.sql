-- Formality becomes style (the column keeps its name): smart → minimal; categories that suggest it also get streetwear.
UPDATE garments SET formality = (
  SELECT json_group_array(v) FROM (
    SELECT DISTINCT CASE value WHEN 'smart' THEN 'minimal' ELSE value END AS v FROM json_each(garments.formality)
    UNION
    SELECT 'streetwear' WHERE garments.type_id IN ('felpe', 't-shirt-top', 'sneakers', 'cappelli', 'tute-sport')
  )
);
--> statement-breakpoint
UPDATE outfits SET formality = 'minimal' WHERE formality = 'smart';
