WITH home_seed(resource_id,catalog_id,slug,name,category,issue_year,manufacturer,source_url) AS (VALUES
('9297c7bc-fd87-58ac-94c5-848211f61641','dff56e72-db72-5483-9145-22a36b78095d','news-1986-fleer-michael-jordan-sticker','1986 Fleer Michael Jordan Sticker','sports-cards','1986','Fleer','https://allvintagecards.com/1986-fleer-michael-jordan-sticker-buying-guide/'),
('74dd574f-b970-5fb1-ad98-f1662a5b5311','7a0fc804-3e3f-5ba8-9778-5b86e31f9d6c','news-1933-double-eagle','1933 Double Eagle','coins-currency','1933','United States Mint','https://new.coinsweekly.com/nations/usa-en/the-1933-double-eagle-is-again-the-most-expensive-coin-of-the-world/'),
('3516559e-374c-5115-a938-4e8ac5b91307','03804aa1-9ef6-58f0-8138-3ff4ade18944','news-marvel-legends-man-thing-wave-bullseye','Marvel Legends Man-Thing Wave Bullseye','toys-figures',NULL,'Hasbro','https://figurefanzero.com/2018/03/05/marvel-legends-man-thing-wave-bullseye-by-hasbro/'),
('fb431a63-d34b-585f-bad6-feb6873f95a5','a4303d55-228b-50cb-af44-c2368352a02e','news-marvel-legends-man-thing-wave-man-thing','Marvel Legends Man-Thing Wave Man-Thing','toys-figures',NULL,'Hasbro','https://figurefanzero.com/2018/03/05/marvel-legends-man-thing-wave-man-thing-by-hasbro/'),
('767e7575-d188-5345-bda2-723ca36f619c','f08b69b1-2dd6-5fbf-b5ec-2ffbd722f127','news-masters-of-the-universe-classics-lodar','Masters of the Universe Classics Lodar','toys-figures',NULL,'Super7','https://figurefanzero.com/2018/03/06/masters-of-the-universe-classics-lodar-by-super7/'),
('a6a0ca0c-fc64-555e-878b-ea9fc911b15b','7a0c679a-8a7b-57ad-b531-9d405b0c17d6','news-alien-lambert-in-compression-suit','Alien Lambert in Compression Suit','toys-figures',NULL,'NECA','https://figurefanzero.com/2018/03/09/alien-lambert-in-compression-suit-by-neca/'),
('84e1dde7-a8af-5d89-8750-12150de96f08','d48b52b2-6545-5e89-bef8-fa43a0c4f025','news-masters-of-the-universe-classics-hawke','Masters of the Universe Classics Hawke','toys-figures',NULL,'Super7','https://figurefanzero.com/2018/03/13/masters-of-the-universe-classics-hawke-by-super7/'),
('6fd46a1c-4013-55c2-9842-30b31aa8cc83','c6e0f19d-5098-57f7-bd64-6814deb9eb20','news-mythic-legions-templar-legion-builder','Mythic Legions Templar Legion Builder','toys-figures',NULL,'Four Horsemen','https://figurefanzero.com/2018/03/15/mythic-legions-templar-legion-builder-by-the-four-horsemen/'),
('66608376-0d56-518e-a5c0-6f55a2f236da','b0b02b48-8c1d-5c9b-9e13-d0e8ea0cc551','news-vitruvian-hacks-warrior-skeleton','Vitruvian HACKS Warrior Skeleton','toys-figures',NULL,'Boss Fight Studios','https://figurefanzero.com/2018/03/16/vitruvian-hacks-warrior-skeleton-by-boss-fight-studios/')
), inserted AS (
INSERT INTO public.news_story_collectibles(story_id,catalog_id,collectible_name,collectible_year,verified)
SELECT DISTINCT n.id,s.catalog_id::uuid,s.name,s.issue_year,false
FROM home_seed s JOIN public.news_stories n ON n.source_url=s.source_url
WHERE NOT EXISTS (SELECT 1 FROM public.news_story_collectibles l WHERE l.story_id=n.id AND l.catalog_id=s.catalog_id::uuid)
RETURNING story_id,catalog_id
)
SELECT (SELECT count(*) FROM home_seed) AS expected_objects,
(SELECT count(*) FROM home_seed s WHERE EXISTS (SELECT 1 FROM public.news_stories n WHERE n.source_url=s.source_url)) AS matched_objects,
(SELECT count(*) FROM inserted) AS new_links;
