-- Dev Seed Data: 12 Fine Jade & Jewelry pieces + variants + media + certificates + 3 SEA sample orders
-- Idempotent (ON CONFLICT DO NOTHING) so re-runs are safe.

-- 1. Products (12 pieces)
INSERT INTO products (id, slug, title_en, title_zh, description_en, description_zh, category, material, origin_en, origin_zh, grade_en, grade_zh, dimensions_text, weight_grams, is_unique, status, featured, created_at)
VALUES
('11111111-1111-1111-1111-111111111001', 'imperial-emerald-jadeite-bangle', 'Imperial Emerald Burmese Jadeite Bangle', '冰种阳绿天然缅甸翡翠圆条手镯',
 'Carved from a single translucent Kachin State boulder, this luminous Grade-A Burmese jadeite bangle exhibits vivid apple-to-imperial emerald veining floating across a fine-grained icy body. Polished to a glassy mirror sheen with zero fractures or chemical treatment.',
 '甄选缅甸帕敢老坑天然A货原石整料雕刻，底妆细腻起冰，一抹灵动阳绿如春水漫溢。全品无纹无裂、未经酸洗注胶优化，自然光下水头通透莹润。天然孤品仅此一件，附带国检NGTC权威鉴定证书。',
 'BANGLE', 'BURMESE_JADEITE', 'Kachin State, Myanmar', '缅甸帕敢老坑', 'Natural Grade-A (Untreated)', '天然A货（无任何优化处理）', '56.2 mm inner Ø × 12.8 mm W × 8.1 mm T', 54.60, TRUE, 'PUBLISHED', TRUE, '2026-11-12T08:00:00Z'),

('11111111-1111-1111-1111-111111111002', 'hetian-mutton-fat-ping-an-kou', 'Hetian Mutton-Fat White Jade Ping An Kou', '新疆和田籽料羊脂白玉平安扣挂件',
 'Hand-shaped from alluvial Xinjiang Hetian nephrite seed jade, this classic Ping An Kou radiates the prized warm, oily mutton-fat luster coveted by collectors. Finished on an adjustable champagne silk cord with an 18K gold bead.',
 '精选新疆和田玉龙喀什河天然籽料精工素面打磨，玉质温润凝脂，油脂光泽柔和内敛。搭配手工编织香槟色真丝挂绳与 18K 黄金转运珠，寓意圆满平安。',
 'PENDANT', 'HETIAN_NEPHRITE', 'Hotan, Xinjiang', '新疆和田籽料', 'Mutton-Fat Grade Natural Nephrite', '天然籽料羊脂级白玉', '31.4 mm Ø × 7.6 mm T (52 cm cord)', 18.20, TRUE, 'PUBLISHED', TRUE, '2026-11-18T10:30:00Z'),

('11111111-1111-1111-1111-111111111003', '18k-gold-imperial-jadeite-ring', '18K Gold Imperial Cabochon Jadeite & Diamond Ring', '18K黄金冰阳绿蛋面翡翠钻石戒指',
 'A glowing oval cabochon of natural Grade-A emerald jadeite elevated in a sculpted 18K solid yellow gold gallery and flanked by 0.28ct of G-VS natural white pavé diamonds.',
 '严选高冰阳绿天然A货椭圆形饱满蛋面，18K 实心黄金手工微镶 0.28 克拉 G 色 VS 级天然真钻。戒臂弧度贴合指型，提供多个标准圈号现货可选。',
 'RING', 'GOLD_JADE', 'Myanmar Jadeite · 18K Solid Gold', '缅甸天然A货蛋面 · 18K金', 'Grade-A Jadeite + 0.28ct G-VS Diamonds', '天然A货翡翠 + 0.28ct 足反真钻', 'Cabochon 8.5 × 6.4 mm · Band 1.9 mm', 4.80, FALSE, 'PUBLISHED', TRUE, '2026-11-22T09:15:00Z'),

('11111111-1111-1111-1111-111111111004', '18k-gold-jadeite-gourd-necklace', '18K Gold Apple-Green Jadeite Gourd Necklace', '18K金高冰苹果绿翡翠福禄葫芦项链',
 'Symbolizing prosperity and good fortune, this petite carved gourd pendant showcases vivid translucent apple-green Burmese jadeite beneath a pavé diamond bail on an 18K yellow gold chain.',
 '精选高冰苹果绿天然A货翡翠精雕小葫芦（谐音“福禄”），造型圆润饱满，搭配 18K 黄金微镶钻扣头与肖邦细链。提供三种链长可选。',
 'NECKLACE', 'GOLD_JADE', 'Myanmar Jadeite · 18K Solid Gold', '缅甸天然A货 · 18K黄金', 'High-Ice Grade-A + Diamond Bail', '高冰种天然A货 + 钻石扣头', 'Gourd 12.2 × 7.8 mm · 18K Fine Chain', 3.40, FALSE, 'PUBLISHED', FALSE, '2026-12-01T14:20:00Z'),

('11111111-1111-1111-1111-111111111005', 'lavender-jadeite-rose-gold-earrings', 'Spring Lavender Jadeite & 18K Rose Gold Earrings', '冰春紫罗兰翡翠18K玫瑰金水滴耳饰',
 'Cut from the same translucent pastel lavender vein to ensure matched color saturation, this one-of-a-kind pair of teardrop cabochons hangs beneath delicate bezel-set diamonds in 18K rose gold.',
 '同料切磨配对的天然冰春紫罗兰水滴蛋面，粉紫优雅不失水头，见光不死。以温润 18K 玫瑰金与包镶圆钻轻盈托举，同料孤品仅此一对。',
 'EARRINGS', 'GOLD_JADE', 'Kachin State, Myanmar', '缅甸天然A货春料', 'Natural Grade-A Lavender + 18K Rose Gold', '天然A货冰春紫罗兰 · 18K玫瑰金', 'Drop 26.5 mm × 9.2 mm', 6.10, TRUE, 'PUBLISHED', FALSE, '2026-12-05T11:00:00Z'),

('11111111-1111-1111-1111-111111111006', 'icy-floating-flower-jadeite-bangle', 'Icy Floating-Flower Jadeite Bangle (Archived)', '高冰种飘兰花翡翠正圈手镯（已售珍藏）',
 'An archival collector piece showcasing serene ink-wash moss-green floating flower inclusions suspended inside glassy pale-celadon old-mine jadeite.',
 '缅甸木那老坑高冰起胶质地，如江南水墨般的飘兰花灵动散落于通透底妆之中。此件孤品已被藏家结缘，保留档案供品鉴参考。',
 'BANGLE', 'BURMESE_JADEITE', 'Mona Old Mine, Myanmar', '缅甸木那老坑', 'High-Ice Natural Grade-A', '高冰起胶天然A货', '54.8 mm inner Ø × 11.4 mm W × 7.8 mm T', 49.30, TRUE, 'SOLD_OUT', FALSE, '2026-10-08T07:00:00Z'),

('11111111-1111-1111-1111-111111111007', 'imperial-glass-jadeite-oval-bangle', 'Mona Icy Green Princess Oval Jadeite Bangle', '缅甸木那高冰晴绿天然翡翠贵妃手镯',
 'Ergonomically contoured in the traditional oval Guifei silhouette for petite wrists. Displays cool icy celadon-green translucency with crisp mirror polish.',
 '缅甸木那场口高冰晴水料精工雕琢贵妃椭圆形制，贴合纤细手腕曲线，上手轻盈显白。自然光下胶感十足、水头清冽通透，孤品仅此一只。',
 'BANGLE', 'BURMESE_JADEITE', 'Mona Mine, Myanmar', '缅甸木那场口', 'Natural Grade-A (Untreated)', '天然A货（无优化）', '53.5 × 47.2 mm oval Ø × 10.6 mm W', 42.80, TRUE, 'PUBLISHED', FALSE, '2026-12-08T09:00:00Z'),

('11111111-1111-1111-1111-111111111008', 'hetian-white-jade-ruyi-pendant', 'Hetian Seed White Jade Carved Ruyi Pendant', '新疆和田籽料羊脂白玉如意吊坠',
 'Finely relief-carved in Suzhou atelier style with auspicious Ruyi cloud scrolls on dense, silky Xinjiang Hetian seed nephrite with an 18K gold bail.',
 '苏州玉雕名家工精雕吉祥如意纹饰，新疆和田籽料白度润泽、结构致密过灯无结构，配 18K 黄金扣头，寓意事事顺遂如意。',
 'PENDANT', 'HETIAN_NEPHRITE', 'Hotan, Xinjiang · Suzhou Carving', '新疆和田籽料 · 苏工精雕', 'Natural Unbleached Seed Nephrite', '天然原皮和田白玉籽料', '34.2 × 22.8 × 8.4 mm', 16.50, TRUE, 'PUBLISHED', FALSE, '2026-12-09T11:30:00Z'),

('11111111-1111-1111-1111-111111111009', '18k-gold-jadeite-saddle-signet-ring', '18K Gold Emerald Jadeite Saddle Band Ring', '18K金镶冰种正阳绿马鞍翡翠戒指',
 'Modern heirloom interpretation of the classic Chinese saddle jadeite ring, bezel-set in satin-finished 18K yellow gold for clean everyday wear.',
 '经典东方马鞍戒面现代重塑，高冰正阳绿天然A货翡翠搭配 18K 哑光拉丝黄金包镶，男女皆宜、简约大气，多圈号现货。',
 'RING', 'GOLD_JADE', 'Myanmar Jadeite · 18K Solid Gold', '缅甸天然A货 · 18K黄金', 'Natural Grade-A + Au750 Gold', '天然A货正阳绿 + 18K实金', 'Saddle 11.0 × 5.2 mm · Band 3.2 mm', 5.90, FALSE, 'PUBLISHED', FALSE, '2026-12-10T10:15:00Z'),

('11111111-1111-1111-1111-111111111010', '18k-gold-jadeite-bean-necklace', '18K Gold Icy Green Four Seasons Bean Necklace', '18K金高冰阳绿翡翠四季豆锁骨链',
 'Three-pod carved Si Ji Dou symbolizing year-round peace and abundance, crafted in bright translucent Burmese jadeite on a luminous 18K gold chain.',
 '圆润饱满三粒四季豆造型，寓意四季平安与连中三元。严选高冰阳绿天然A货料子，搭配 18K 金细链，提供多种链长。',
 'NECKLACE', 'GOLD_JADE', 'Myanmar Jadeite · 18K Solid Gold', '缅甸天然A货 · 18K黄金', 'High-Ice Grade-A + 18K Gold', '高冰天然A货 + 18K黄金', 'Bean 16.4 × 6.8 mm · 18K Chain', 3.90, FALSE, 'PUBLISHED', FALSE, '2026-12-11T08:40:00Z'),

('11111111-1111-1111-1111-111111111011', '18k-gold-jadeite-cabochon-stud-earrings', '18K Rose Gold Icy Jadeite Halo Stud Earrings', '18K玫瑰金高冰翡翠围钻蛋面耳钉',
 'Matched pair of glowing icy-green Grade-A jadeite cabochons framed by delicate micro-pavé diamond halos in 18K gold.',
 '色种俱佳的高冰正绿蛋面成对镶嵌，18K 金微镶天然足反碎钻围绕，衬托肤色通透优雅，通勤宴会皆宜。',
 'EARRINGS', 'GOLD_JADE', 'Myanmar Jadeite · 18K Rose Gold', '缅甸天然A货 · 18K玫瑰金', 'Grade-A Jadeite + 0.18ct Diamonds', '天然A货翡翠 + 0.18ct 真钻', 'Stud 8.8 × 7.2 mm each', 3.10, FALSE, 'PUBLISHED', FALSE, '2026-12-12T12:00:00Z'),

('11111111-1111-1111-1111-111111111012', 'imperial-collectors-emerald-bangle-58mm', 'Collector Old-Mine Emerald Jadeite Bangle (58mm)', '收藏级老坑满阳绿翡翠正圈大圈口手镯',
 'A rare larger-wrist collector bangle (58.0 mm inner diameter) cut from dense old-mine Kachin rough, displaying rich imperial green bands with glowing fluorescence.',
 '难得一见的 58.0 黄金大圈口老坑正圈手镯，满色阳绿浓郁鲜活，起冰起荧光，无纹无裂，收藏传世之选。',
 'BANGLE', 'BURMESE_JADEITE', 'Kachin State, Myanmar', '缅甸帕敢老坑', 'Collector Natural Grade-A', '收藏级天然A货翡翠', '58.0 mm inner Ø × 13.4 mm W × 8.5 mm T', 59.40, TRUE, 'PUBLISHED', FALSE, '2026-12-14T16:10:00Z')
ON CONFLICT (slug) DO NOTHING;

-- 2. Variants
INSERT INTO product_variants (id, product_id, sku, label_en, label_zh, price_cents_usd, stock_qty, reserved_qty)
VALUES
('22222222-2222-2222-2222-222222222001', '11111111-1111-1111-1111-111111111001', 'YX-BG-001', '56.2 mm · One-of-a-Kind', '56.2 圈口 · 孤品仅此一件', 485000, 1, 0),
('22222222-2222-2222-2222-222222222002', '11111111-1111-1111-1111-111111111002', 'YX-PD-014', 'One-of-a-Kind Seed Jade', '孤品籽料平安扣', 168000, 1, 0),
('22222222-2222-2222-2222-222222222003', '11111111-1111-1111-1111-111111111003', 'YX-RG-102-5', 'US Size 5 (HK 10)', '美码 5号 (港码 10号)', 128000, 3, 0),
('22222222-2222-2222-2222-222222222004', '11111111-1111-1111-1111-111111111003', 'YX-RG-102-6', 'US Size 6 (HK 12)', '美码 6号 (港码 12号)', 128000, 4, 0),
('22222222-2222-2222-2222-222222222005', '11111111-1111-1111-1111-111111111003', 'YX-RG-102-7', 'US Size 7 (HK 14)', '美码 7号 (港码 14号)', 128000, 2, 0),
('22222222-2222-2222-2222-222222222006', '11111111-1111-1111-1111-111111111003', 'YX-RG-102-8', 'US Size 8 (HK 16)', '美码 8号 (港码 16号)', 132000, 0, 0),
('22222222-2222-2222-2222-222222222007', '11111111-1111-1111-1111-111111111004', 'YX-NK-205-16', '16" Collar Chain (40 cm)', '40cm 锁骨链', 78000, 5, 0),
('22222222-2222-2222-2222-222222222008', '11111111-1111-1111-1111-111111111004', 'YX-NK-205-18', '18" Standard Chain (45 cm)', '45cm 标准链', 82000, 6, 0),
('22222222-2222-2222-2222-222222222009', '11111111-1111-1111-1111-111111111004', 'YX-NK-205-20', '20" Elongated Chain (50 cm)', '50cm 长款链', 86000, 2, 0),
('22222222-2222-2222-2222-222222222010', '11111111-1111-1111-1111-111111111005', 'YX-ER-009', 'Matched Pair · One-of-a-Kind', '同料配对 · 孤品仅此一对', 215000, 1, 0),
('22222222-2222-2222-2222-222222222011', '11111111-1111-1111-1111-111111111006', 'YX-BG-004', '54.8 mm · One-of-a-Kind', '54.8 圈口 · 孤品', 360000, 0, 0),
('22222222-2222-2222-2222-222222222012', '11111111-1111-1111-1111-111111111007', 'YX-BG-007', '53.5 mm Oval · One-of-a-Kind', '53.5 贵妃圈口 · 孤品', 298000, 1, 0),
('22222222-2222-2222-2222-222222222013', '11111111-1111-1111-1111-111111111008', 'YX-PD-021', 'One-of-a-Kind Suzhou Carving', '苏工孤品如意', 195000, 1, 0),
('22222222-2222-2222-2222-222222222014', '11111111-1111-1111-1111-111111111009', 'YX-RG-118-6', 'US Size 6 (HK 12)', '美码 6号 (港码 12号)', 145000, 2, 0),
('22222222-2222-2222-2222-222222222015', '11111111-1111-1111-1111-111111111009', 'YX-RG-118-7', 'US Size 7 (HK 14)', '美码 7号 (港码 14号)', 145000, 3, 0),
('22222222-2222-2222-2222-222222222016', '11111111-1111-1111-1111-111111111009', 'YX-RG-118-9', 'US Size 9 (HK 19)', '美码 9号 (港码 19号)', 152000, 2, 0),
('22222222-2222-2222-2222-222222222017', '11111111-1111-1111-1111-111111111010', 'YX-NK-219-16', '16" Chain (40 cm)', '40cm 锁骨链', 89000, 4, 0),
('22222222-2222-2222-2222-222222222018', '11111111-1111-1111-1111-111111111010', 'YX-NK-219-18', '18" Chain (45 cm)', '45cm 标准链', 92000, 5, 0),
('22222222-2222-2222-2222-222222222019', '11111111-1111-1111-1111-111111111011', 'YX-ER-024-RG', '18K Rose Gold Setting', '18K 玫瑰金镶嵌', 96000, 4, 0),
('22222222-2222-2222-2222-222222222020', '11111111-1111-1111-1111-111111111011', 'YX-ER-024-YG', '18K Yellow Gold Setting', '18K 黄金镶嵌', 96000, 3, 0),
('22222222-2222-2222-2222-222222222021', '11111111-1111-1111-1111-111111111012', 'YX-BG-012', '58.0 mm · One-of-a-Kind', '58.0 圈口 · 收藏孤品', 620000, 1, 0)
ON CONFLICT (sku) DO NOTHING;

-- 3. Media (Video + Primary 1:1 Studio Photo per piece)
INSERT INTO product_media (id, product_id, media_type, provider_id, playback_url, thumbnail_url, status, duration_seconds, caption_en, caption_zh, sort_order)
VALUES
('33333333-3333-3333-3333-333333333001', '11111111-1111-1111-1111-111111111001', 'VIDEO', 'cf-stream-89a1f2c3', '/images/bangle-imperial.jpg', '/images/bangle-imperial.jpg', 'READY', 24, 'Natural Daylight 360° Walkthrough', '自然光 360° 实拍鉴赏', 0),
('33333333-3333-3333-3333-333333333002', '11111111-1111-1111-1111-111111111001', 'IMAGE', 'r2/products/bangle-imperial.jpg', '/images/bangle-imperial.jpg', '/images/bangle-imperial.jpg', 'READY', NULL, 'Studio Macro — Front Face', '棚拍微距 · 正面色泽', 1),
('33333333-3333-3333-3333-333333333003', '11111111-1111-1111-1111-111111111002', 'VIDEO', 'cf-stream-41c7d8a9', '/images/pendant-hetian.jpg', '/images/pendant-hetian.jpg', 'READY', 19, 'Oiliness & Soft-Light Inspection', '打灯细度与油润度实拍', 0),
('33333333-3333-3333-3333-333333333004', '11111111-1111-1111-1111-111111111002', 'IMAGE', 'r2/products/pendant-hetian.jpg', '/images/pendant-hetian.jpg', '/images/pendant-hetian.jpg', 'READY', NULL, 'Studio Front View', '正面油润质感展示', 1),
('33333333-3333-3333-3333-333333333005', '11111111-1111-1111-1111-111111111003', 'VIDEO', 'cf-stream-72b0e4d1', '/images/ring-gold-jade.jpg', '/images/ring-gold-jade.jpg', 'READY', 21, 'Cabochon Glow & Diamond Sparkle', '蛋面荧光与钻戒火彩实拍', 0),
('33333333-3333-3333-3333-333333333006', '11111111-1111-1111-1111-111111111003', 'IMAGE', 'r2/products/ring-gold-jade.jpg', '/images/ring-gold-jade.jpg', '/images/ring-gold-jade.jpg', 'READY', NULL, 'Setting Detail', '18K金镶口工艺', 1),
('33333333-3333-3333-3333-333333333007', '11111111-1111-1111-1111-111111111004', 'VIDEO', 'cf-stream-55e9a1b0', '/images/necklace-gourd.jpg', '/images/necklace-gourd.jpg', 'READY', 16, 'Collarbone Drape & Light Play', '锁骨佩戴光感实拍', 0),
('33333333-3333-3333-3333-333333333008', '11111111-1111-1111-1111-111111111004', 'IMAGE', 'r2/products/necklace-gourd.jpg', '/images/necklace-gourd.jpg', '/images/necklace-gourd.jpg', 'READY', NULL, 'Studio Flat-Lay', '微距细节展示', 1),
('33333333-3333-3333-3333-333333333009', '11111111-1111-1111-1111-111111111005', 'VIDEO', 'cf-stream-63d2c7f9', '/images/earrings-lavender.jpg', '/images/earrings-lavender.jpg', 'READY', 18, 'Daylight Lavender Hue Verification', '自然光紫罗兰色泽实拍', 0),
('33333333-3333-3333-3333-333333333010', '11111111-1111-1111-1111-111111111005', 'IMAGE', 'r2/products/earrings-lavender.jpg', '/images/earrings-lavender.jpg', '/images/earrings-lavender.jpg', 'READY', NULL, 'Studio Pair Macro', '成对微距展示', 1),
('33333333-3333-3333-3333-333333333011', '11111111-1111-1111-1111-111111111006', 'VIDEO', 'cf-stream-19f4b2e8', '/images/bangle-floating-flower.jpg', '/images/bangle-floating-flower.jpg', 'READY', 22, 'Archival Studio Video', '已售藏品留档视频', 0),
('33333333-3333-3333-3333-333333333012', '11111111-1111-1111-1111-111111111006', 'IMAGE', 'r2/products/bangle-floating-flower.jpg', '/images/bangle-floating-flower.jpg', '/images/bangle-floating-flower.jpg', 'READY', NULL, 'Floating Flower Detail', '冰种飘花细节', 1),
('33333333-3333-3333-3333-333333333013', '11111111-1111-1111-1111-111111111007', 'VIDEO', 'cf-stream-77a4d2c1', '/images/bangle-floating-flower.jpg', '/images/bangle-floating-flower.jpg', 'READY', 20, 'Petite Wrist Fit & Luster', '贵妃圈口上手实拍', 0),
('33333333-3333-3333-3333-333333333014', '11111111-1111-1111-1111-111111111007', 'IMAGE', 'r2/products/bangle-guifei.jpg', '/images/bangle-floating-flower.jpg', '/images/bangle-floating-flower.jpg', 'READY', NULL, 'Oval Profile', '贵妃镯型', 1),
('33333333-3333-3333-3333-333333333015', '11111111-1111-1111-1111-111111111008', 'VIDEO', 'cf-stream-88b3e1a2', '/images/pendant-hetian.jpg', '/images/pendant-hetian.jpg', 'READY', 18, 'Suzhou Carving Detail', '苏工线条鉴赏', 0),
('33333333-3333-3333-3333-333333333016', '11111111-1111-1111-1111-111111111008', 'IMAGE', 'r2/products/pendant-ruyi.jpg', '/images/pendant-hetian.jpg', '/images/pendant-hetian.jpg', 'READY', NULL, 'Front Detail', '正面细节', 1),
('33333333-3333-3333-3333-333333333017', '11111111-1111-1111-1111-111111111009', 'VIDEO', 'cf-stream-99c1f0e3', '/images/ring-gold-jade.jpg', '/images/ring-gold-jade.jpg', 'READY', 17, 'Satin 18K Gold Glow', '拉丝18K金马鞍实拍', 0),
('33333333-3333-3333-3333-333333333018', '11111111-1111-1111-1111-111111111009', 'IMAGE', 'r2/products/ring-saddle.jpg', '/images/ring-gold-jade.jpg', '/images/ring-gold-jade.jpg', 'READY', NULL, 'Ring Macro', '戒面微距', 1),
('33333333-3333-3333-3333-333333333019', '11111111-1111-1111-1111-111111111010', 'VIDEO', 'cf-stream-10d4a8b7', '/images/necklace-gourd.jpg', '/images/necklace-gourd.jpg', 'READY', 15, 'Daylight Translucency', '自然光水头展示', 0),
('33333333-3333-3333-3333-333333333020', '11111111-1111-1111-1111-111111111010', 'IMAGE', 'r2/products/necklace-bean.jpg', '/images/necklace-gourd.jpg', '/images/necklace-gourd.jpg', 'READY', NULL, 'Necklace Detail', '项链微距', 1),
('33333333-3333-3333-3333-333333333021', '11111111-1111-1111-1111-111111111011', 'VIDEO', 'cf-stream-11e8b3c9', '/images/earrings-lavender.jpg', '/images/earrings-lavender.jpg', 'READY', 16, 'Diamond Halo Sparkle', '围钻火彩实拍', 0),
('33333333-3333-3333-3333-333333333022', '11111111-1111-1111-1111-111111111011', 'IMAGE', 'r2/products/earrings-stud.jpg', '/images/earrings-lavender.jpg', '/images/earrings-lavender.jpg', 'READY', NULL, 'Pair Macro', '耳钉细节', 1),
('33333333-3333-3333-3333-333333333023', '11111111-1111-1111-1111-111111111012', 'VIDEO', 'cf-stream-12f9a7d4', '/images/bangle-imperial.jpg', '/images/bangle-imperial.jpg', 'READY', 26, 'Outdoor Sunlight Color Fidelity', '户外自然光荧光实拍', 0),
('33333333-3333-3333-3333-333333333024', '11111111-1111-1111-1111-111111111012', 'IMAGE', 'r2/products/bangle-58mm.jpg', '/images/bangle-imperial.jpg', '/images/bangle-imperial.jpg', 'READY', NULL, 'Full Ring Macro', '正圈全景', 1)
ON CONFLICT (id) DO NOTHING;

-- 4. Authenticity Certificates
INSERT INTO product_certificates (id, product_id, cert_number, issuer_name_en, issuer_name_zh, issued_date, image_url, verified_note_en, verified_note_zh)
VALUES
('44444444-4444-4444-4444-444444444001', '11111111-1111-1111-1111-111111111001', 'NGTC-2026-884129', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-10-18', '/images/certificate-ngtc.jpg', 'Confirmed Natural Jadeite-Jade (Grade-A). No polymer impregnation detected.', '检测结论：天然翡翠（A货），无树脂充填特征。'),
('44444444-4444-4444-4444-444444444002', '11111111-1111-1111-1111-111111111002', 'GIC-2026-441092', 'GIC — Gemological Institute of China', 'GIC 中国地质大学珠宝检测中心', '2026-11-04', '/images/certificate-ngtc.jpg', 'Confirmed Natural Nephrite (Hetian White Jade).', '检测结论：天然和田玉（白玉），润度极佳。'),
('44444444-4444-4444-4444-444444444003', '11111111-1111-1111-1111-111111111003', 'NGTC-2026-901544', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-11-20', '/images/certificate-ngtc.jpg', 'Natural Grade-A Jadeite set in Au750 gold with natural diamonds.', '检测结论：天然A货翡翠镶嵌 18K金及天然钻石。'),
('44444444-4444-4444-4444-444444444004', '11111111-1111-1111-1111-111111111004', 'NGTC-2026-773120', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-11-28', '/images/certificate-ngtc.jpg', 'Natural Grade-A Jadeite gourd pendant with Au750 chain.', '检测结论：天然翡翠（A货）葫芦吊坠配 18K金链。'),
('44444444-4444-4444-4444-444444444005', '11111111-1111-1111-1111-111111111005', 'GIA-2026-5219488', 'GIA — Gemological Institute of America', 'GIA 美国宝石研究院', '2026-12-03', '/images/certificate-ngtc.jpg', 'Natural Jadeite Jade — Type A, untreated.', 'GIA 鉴定报告：天然A货紫罗兰翡翠，无染色注胶。'),
('44444444-4444-4444-4444-444444444006', '11111111-1111-1111-1111-111111111006', 'NGTC-2026-662018', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-09-21', '/images/certificate-ngtc.jpg', 'Confirmed Natural Grade-A Burmese Jadeite (Archived).', '检测结论：天然翡翠（A货）已售留档证书。'),
('44444444-4444-4444-4444-444444444007', '11111111-1111-1111-1111-111111111007', 'NGTC-2026-912405', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-12-08', '/images/certificate-ngtc.jpg', 'Confirmed Natural Grade-A Jadeite (Untreated).', '检测结论：天然翡翠（A货），无优化处理。'),
('44444444-4444-4444-4444-444444444008', '11111111-1111-1111-1111-111111111008', 'GIC-2026-508821', 'GIC — Gemological Institute of China', 'GIC 中国地质大学珠宝检测中心', '2026-12-09', '/images/certificate-ngtc.jpg', 'Natural Hetian White Nephrite, untreated.', '检测结论：天然和田白玉，玉质温润。'),
('44444444-4444-4444-4444-444444444009', '11111111-1111-1111-1111-111111111009', 'NGTC-2026-930114', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-12-10', '/images/certificate-ngtc.jpg', 'Natural Grade-A Jadeite set in Au750 yellow gold.', '检测结论：天然翡翠（A货）镶嵌 Au750 18K金。'),
('44444444-4444-4444-4444-444444444010', '11111111-1111-1111-1111-111111111010', 'NGTC-2026-945201', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-12-11', '/images/certificate-ngtc.jpg', 'Natural Grade-A Jadeite with Au750 chain.', '检测结论：天然A货翡翠四季豆配 18K金链。'),
('44444444-4444-4444-4444-444444444011', '11111111-1111-1111-1111-111111111011', 'NGTC-2026-951088', 'NGTC — National Gemstone Testing Center', 'NGTC 国家珠宝玉石质量监督检验中心', '2026-12-12', '/images/certificate-ngtc.jpg', 'Natural Grade-A Jadeite with diamonds in Au750.', '检测结论：天然A货翡翠配真钻，Au750 18K金。'),
('44444444-4444-4444-4444-444444444012', '11111111-1111-1111-1111-111111111012', 'GIA-2026-6104922', 'GIA — Gemological Institute of America', 'GIA 美国宝石研究院', '2026-12-14', '/images/certificate-ngtc.jpg', 'GIA Type A Natural Jadeite Jade — Untreated.', 'GIA 权威鉴定：天然A货翡翠，无染色无注胶。')
ON CONFLICT (product_id) DO NOTHING;

-- 5. Initial Audit Log Entry
INSERT INTO admin_audit_logs (admin_email, action, entity_type, entity_id, summary)
VALUES
('system@yuexiatelier.com', 'DB_SEEDED', 'PRODUCT', 'V4__seed_dev_catalog', 'Seeded 12 bilingual jade & jewelry pieces and 3 SEA shipping zones into PostgreSQL.');
