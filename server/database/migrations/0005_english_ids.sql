-- Ids in English (labels stay Italian). Old value → new value for every stored id.
CREATE TEMP TABLE type_ids (old text PRIMARY KEY, new text NOT NULL);
--> statement-breakpoint
INSERT INTO type_ids (old, new) VALUES
  ('t-shirt-top', 't-shirts-tops'),
  ('camicie', 'shirts'),
  ('polo', 'polos'),
  ('felpe', 'sweatshirts'),
  ('maglioni-cardigan', 'sweaters-cardigans'),
  ('gilet', 'vests'),
  ('blazer', 'blazers'),
  ('giacche', 'jackets'),
  ('cappotti', 'coats'),
  ('pantaloni', 'trousers'),
  ('tute-sport', 'sportswear'),
  ('gonne', 'skirts'),
  ('vestiti', 'dresses'),
  ('tute-intere', 'jumpsuits'),
  ('stivali', 'boots'),
  ('scarpe-eleganti', 'dress-shoes'),
  ('mocassini', 'loafers'),
  ('sandali-ciabatte', 'sandals-slides'),
  ('scarpe-tacco', 'heels'),
  ('ballerine', 'ballet-flats'),
  ('cappelli', 'hats-caps'),
  ('borse-zaini', 'bags-backpacks'),
  ('cinture', 'belts'),
  ('occhiali', 'glasses'),
  ('orologi-gioielli', 'watches-jewellery'),
  ('sciarpe-guanti', 'scarves-gloves');
--> statement-breakpoint
-- garments.type_id references garment_types.id: add each catalogue row under its new id, move garments, then drop the old row.
-- Custom categories keep their uuid; jeans, shorts and sneakers are the same word in English.
INSERT INTO garment_types (id, slot, label, builtin, section, gender, position)
SELECT m.new, t.slot, t.label, t.builtin, t.section, t.gender, t.position FROM garment_types t JOIN type_ids m ON m.old = t.id;
--> statement-breakpoint
UPDATE garments SET type_id = (SELECT new FROM type_ids WHERE old = garments.type_id) WHERE type_id IN (SELECT old FROM type_ids);
--> statement-breakpoint
DELETE FROM garment_types WHERE id IN (SELECT old FROM type_ids);
--> statement-breakpoint
DROP TABLE type_ids;
--> statement-breakpoint
UPDATE garment_types SET
  slot = CASE slot WHEN 'testa' THEN 'head' WHEN 'sopra_base' THEN 'top' WHEN 'sopra_strato' THEN 'layer' WHEN 'capospalla' THEN 'outerwear' WHEN 'sotto' THEN 'bottom' WHEN 'intero' THEN 'dress' WHEN 'piedi' THEN 'feet' WHEN 'accessori' THEN 'accessories' ELSE slot END,
  section = CASE section WHEN 'abbigliamento' THEN 'clothing' WHEN 'scarpe' THEN 'shoes' WHEN 'accessori' THEN 'accessories' ELSE section END,
  gender = CASE gender WHEN 'tutti' THEN 'all' WHEN 'uomo' THEN 'men' WHEN 'donna' THEN 'women' ELSE gender END;
--> statement-breakpoint
-- The 'formality' columns hold styles (see schema.ts).
UPDATE garments SET
  slot = CASE slot WHEN 'testa' THEN 'head' WHEN 'sopra_base' THEN 'top' WHEN 'sopra_strato' THEN 'layer' WHEN 'capospalla' THEN 'outerwear' WHEN 'sotto' THEN 'bottom' WHEN 'intero' THEN 'dress' WHEN 'piedi' THEN 'feet' WHEN 'accessori' THEN 'accessories' ELSE slot END,
  formality = (SELECT json_group_array(CASE value WHEN 'elegante' THEN 'elegant' ELSE value END) FROM json_each(garments.formality)),
  seasons = (SELECT json_group_array(CASE value WHEN 'caldo' THEN 'hot' WHEN 'mezza' THEN 'mild' WHEN 'freddo' THEN 'cold' ELSE value END) FROM json_each(garments.seasons));
--> statement-breakpoint
UPDATE outfits SET formality = CASE formality WHEN 'elegante' THEN 'elegant' ELSE formality END, season = CASE season WHEN 'caldo' THEN 'hot' WHEN 'mezza' THEN 'mild' WHEN 'freddo' THEN 'cold' ELSE season END;
--> statement-breakpoint
UPDATE outfit_items SET slot = CASE slot WHEN 'testa' THEN 'head' WHEN 'sopra_base' THEN 'top' WHEN 'sopra_strato' THEN 'layer' WHEN 'capospalla' THEN 'outerwear' WHEN 'sotto' THEN 'bottom' WHEN 'intero' THEN 'dress' WHEN 'piedi' THEN 'feet' WHEN 'accessori' THEN 'accessories' ELSE slot END;
--> statement-breakpoint
-- Settings values are JSON text.
UPDATE settings SET value = CASE value WHEN '"uomo"' THEN '"men"' WHEN '"donna"' THEN '"women"' WHEN '"entrambi"' THEN '"both"' ELSE value END WHERE key = 'gender';
