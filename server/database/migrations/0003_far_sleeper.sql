CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `garment_types` ADD `section` text DEFAULT 'abbigliamento' NOT NULL;--> statement-breakpoint
ALTER TABLE `garment_types` ADD `gender` text DEFAULT 'tutti' NOT NULL;--> statement-breakpoint
ALTER TABLE `garment_types` ADD `position` integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
-- Shop catalogue (generated from shared/domain.ts CATALOGUE and OLD_TYPE_MAP).
INSERT INTO garment_types (id, slot, label, builtin, section, gender, position) VALUES
('t-shirt-top', 'sopra_base', 'T-shirt e top', 1, 'abbigliamento', 'tutti', 0),
('camicie', 'sopra_base', 'Camicie', 1, 'abbigliamento', 'tutti', 1),
('polo', 'sopra_base', 'Polo', 1, 'abbigliamento', 'uomo', 2),
('felpe', 'sopra_strato', 'Felpe', 1, 'abbigliamento', 'tutti', 3),
('maglioni-cardigan', 'sopra_strato', 'Maglioni e cardigan', 1, 'abbigliamento', 'tutti', 4),
('gilet', 'sopra_strato', 'Gilet', 1, 'abbigliamento', 'tutti', 5),
('blazer', 'capospalla', 'Blazer', 1, 'abbigliamento', 'tutti', 6),
('giacche', 'capospalla', 'Giacche', 1, 'abbigliamento', 'tutti', 7),
('cappotti', 'capospalla', 'Cappotti', 1, 'abbigliamento', 'tutti', 8),
('pantaloni', 'sotto', 'Pantaloni', 1, 'abbigliamento', 'tutti', 9),
('jeans', 'sotto', 'Jeans', 1, 'abbigliamento', 'tutti', 10),
('shorts', 'sotto', 'Shorts', 1, 'abbigliamento', 'tutti', 11),
('tute-sport', 'sotto', 'Tute e sport', 1, 'abbigliamento', 'tutti', 12),
('gonne', 'sotto', 'Gonne', 1, 'abbigliamento', 'donna', 13),
('vestiti', 'intero', 'Vestiti', 1, 'abbigliamento', 'donna', 14),
('tute-intere', 'intero', 'Tute intere', 1, 'abbigliamento', 'donna', 15),
('sneakers', 'piedi', 'Sneakers', 1, 'scarpe', 'tutti', 16),
('stivali', 'piedi', 'Stivali', 1, 'scarpe', 'tutti', 17),
('scarpe-eleganti', 'piedi', 'Scarpe eleganti', 1, 'scarpe', 'uomo', 18),
('mocassini', 'piedi', 'Mocassini', 1, 'scarpe', 'uomo', 19),
('sandali-ciabatte', 'piedi', 'Sandali e ciabatte', 1, 'scarpe', 'tutti', 20),
('scarpe-tacco', 'piedi', 'Scarpe col tacco', 1, 'scarpe', 'donna', 21),
('ballerine', 'piedi', 'Ballerine', 1, 'scarpe', 'donna', 22),
('cappelli', 'testa', 'Cappelli e berretti', 1, 'accessori', 'tutti', 23),
('borse-zaini', 'accessori', 'Borse e zaini', 1, 'accessori', 'tutti', 24),
('cinture', 'accessori', 'Cinture', 1, 'accessori', 'tutti', 25),
('occhiali', 'accessori', 'Occhiali', 1, 'accessori', 'tutti', 26),
('orologi-gioielli', 'accessori', 'Orologi e gioielli', 1, 'accessori', 'tutti', 27),
('sciarpe-guanti', 'accessori', 'Sciarpe e guanti', 1, 'accessori', 'tutti', 28);
--> statement-breakpoint
UPDATE garments SET type_id = CASE type_id
  WHEN 'testa-cappello' THEN 'cappelli'
  WHEN 'testa-berretto' THEN 'cappelli'
  WHEN 'testa-cappellino' THEN 'cappelli'
  WHEN 'sopra_base-t-shirt' THEN 't-shirt-top'
  WHEN 'sopra_base-canotta' THEN 't-shirt-top'
  WHEN 'sopra_base-camicia' THEN 'camicie'
  WHEN 'sopra_base-polo' THEN 'polo'
  WHEN 'sopra_strato-maglione' THEN 'maglioni-cardigan'
  WHEN 'sopra_strato-cardigan' THEN 'maglioni-cardigan'
  WHEN 'sopra_strato-felpa' THEN 'felpe'
  WHEN 'sopra_strato-gilet' THEN 'gilet'
  WHEN 'capospalla-giacca' THEN 'giacche'
  WHEN 'capospalla-piumino' THEN 'giacche'
  WHEN 'capospalla-blazer' THEN 'blazer'
  WHEN 'capospalla-cappotto' THEN 'cappotti'
  WHEN 'sotto-pantaloni' THEN 'pantaloni'
  WHEN 'sotto-jeans' THEN 'jeans'
  WHEN 'sotto-gonna' THEN 'gonne'
  WHEN 'sotto-shorts' THEN 'shorts'
  WHEN 'piedi-scarpe' THEN 'scarpe-eleganti'
  WHEN 'piedi-sneakers' THEN 'sneakers'
  WHEN 'piedi-stivali' THEN 'stivali'
  WHEN 'accessori-cintura' THEN 'cinture'
  WHEN 'accessori-borsa' THEN 'borse-zaini'
  WHEN 'accessori-orologio' THEN 'orologi-gioielli'
  WHEN 'accessori-sciarpa' THEN 'sciarpe-guanti'
  WHEN 'accessori-occhiali' THEN 'occhiali'
  ELSE type_id END;
--> statement-breakpoint
UPDATE garments SET slot = (SELECT slot FROM garment_types t WHERE t.id = garments.type_id) WHERE type_id IS NOT NULL;
--> statement-breakpoint
DELETE FROM garment_types WHERE id IN ('testa-cappello', 'testa-berretto', 'testa-cappellino', 'sopra_base-t-shirt', 'sopra_base-canotta', 'sopra_base-camicia', 'sopra_base-polo', 'sopra_strato-maglione', 'sopra_strato-cardigan', 'sopra_strato-felpa', 'sopra_strato-gilet', 'capospalla-giacca', 'capospalla-piumino', 'capospalla-blazer', 'capospalla-cappotto', 'sotto-pantaloni', 'sotto-jeans', 'sotto-gonna', 'sotto-shorts', 'piedi-scarpe', 'piedi-sneakers', 'piedi-stivali', 'accessori-cintura', 'accessori-borsa', 'accessori-orologio', 'accessori-sciarpa', 'accessori-occhiali');
--> statement-breakpoint
UPDATE garment_types SET section = CASE slot WHEN 'piedi' THEN 'scarpe' WHEN 'testa' THEN 'accessori' WHEN 'accessori' THEN 'accessori' ELSE 'abbigliamento' END, position = 1000 WHERE builtin = 0;
--> statement-breakpoint
-- A custom category named like a catalogue one (the old form suggested "Mocassini") merges into it.
UPDATE garments SET type_id = (SELECT b.id FROM garment_types c JOIN garment_types b ON b.builtin = 1 AND lower(b.label) = lower(c.label) WHERE c.id = garments.type_id AND c.builtin = 0)
WHERE type_id IN (SELECT c.id FROM garment_types c JOIN garment_types b ON b.builtin = 1 AND lower(b.label) = lower(c.label) WHERE c.builtin = 0);
--> statement-breakpoint
UPDATE garments SET slot = (SELECT slot FROM garment_types t WHERE t.id = garments.type_id) WHERE type_id IS NOT NULL;
--> statement-breakpoint
DELETE FROM garment_types WHERE builtin = 0 AND lower(label) IN (SELECT lower(label) FROM garment_types WHERE builtin = 1);
