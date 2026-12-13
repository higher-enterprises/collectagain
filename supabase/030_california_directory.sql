begin;
create temporary table ca_seed(slug text,name text,category text,city text,region text,postal_code text,address text) on commit drop;
insert into ca_seed values
('true-sports-cards-collectibles-rocklin-card-shops','True Sports Cards & Collectibles','Card Shops','Rocklin','CA','95677','6661 Stanford Ranch Rd Ste P'),
('teammates-sports-cards-and-collectibles-modesto-card-shops','Teammates Sports Cards and Collectibles','Card Shops','Modesto','CA','95350','2900 Standiford Ave #12a'),
('burbank-sportscards-burbank-card-shops','Burbank Sportscards','Card Shops','Burbank','CA','91505','935 N Hollywood Way'),
('empire-s-comics-vault-sacramento-comic-book-stores','Empire''s Comics Vault','Comic Book Stores','Sacramento','CA','95825','1120 Fulton Ave'),
('secret-identity-comics-fresno-comic-book-stores','Secret Identity Comics','Comic Book Stores','Fresno','CA','93720','7450 N Fresno St'),
('al-s-comic-shop-stockton-comic-book-stores','Al''s Comic Shop','Comic Book Stores','Stockton','CA','95204','1847 Pacific Ave'),
('world-s-best-comics-and-toys-sacramento-toy-stores','World''s Best Comics and Toys','Toy Stores','Sacramento','CA','95821','2608 Watt Ave'),
('a-1-comics-sacramento-toy-stores','A-1 Comics','Toy Stores','Sacramento','CA','95841','5361 Auburn Blvd'),
('witter-coin-san-francisco-coin-stamp-dealers','Witter Coin','Coin & Stamp Dealers','San Francisco','CA','',''),
('clovis-cards-coins-clovis-coin-stamp-dealers','Clovis Cards & Coins','Coin & Stamp Dealers','Clovis','CA','',''),
('excelsior-coin-gallery-sacramento-coin-stamp-dealers','Excelsior Coin Gallery','Coin & Stamp Dealers','Sacramento','CA','',''),
('diamond-service-grading-rohnert-park-grading-services','Diamond Service Grading','Grading Services','Rohnert Park','CA','','5800 Redwood Dr unit B1'),
('arena-club-los-angeles-grading-services','Arena Club','Grading Services','Los Angeles','CA','',''),
('burbank-sportscards-burbank-grading-services','Burbank Sportscards','Grading Services','Burbank','CA','91505','935 N Hollywood Way'),
('collectors-corner-card-show-san-diego-card-shows','Collectors Corner Card Show','Card Shows','San Diego','CA','',''),
('tenth-inning-productions-walnut-creek-card-shows','Tenth Inning Productions','Card Shows','Walnut Creek','CA','',''),
('la-card-dude-card-show-los-angeles-card-shows','LA Card Dude Card Show','Card Shows','Los Angeles','CA','',''),
('alameda-coin-club-alameda-collector-clubs','Alameda Coin Club','Collector Clubs','Alameda','CA','','1550 Oak Street'),
('ancient-coin-club-of-los-angeles-los-angeles-collector-clubs','Ancient Coin Club of Los Angeles','Collector Clubs','Los Angeles','CA','','2701 N Sepulveda Blvd'),
('chula-vista-coin-club-bonita-collector-clubs','Chula Vista Coin Club','Collector Clubs','Bonita','CA','91902','4900 Bonita Road'),
('iberian-international-patterson-dealers','Iberian International','Dealers','Patterson','CA','',''),
('mare-meteorites-lathrop-dealers','Mare Meteorites','Dealers','Lathrop','CA','',''),
('mcintosh-collectibles-sacramento-dealers','McIntosh Collectibles','Dealers','Sacramento','CA','',''),
('based-trading-cards-sacramento-online-retailers','Based Trading Cards','Online Retailers','Sacramento','CA','',''),
('dvy-cards-collectibles-martinez-online-retailers','DVY Cards & Collectibles','Online Retailers','Martinez','CA','',''),
('papa-joey-s-collectibles-national-city-online-retailers','Papa Joey''s Collectibles','Online Retailers','National City','CA','',''),
('cardboard-gold-rancho-santa-margarita-manufacturers','Cardboard Gold','Manufacturers','Rancho Santa Margarita','CA','',''),
('teammates-sports-cards-and-collectibles-modesto-trade-nights','Teammates Sports Cards and Collectibles','Trade Nights','Modesto','CA','95350','2900 Standiford Ave #12a');
insert into public.directory_listings(slug,name,category,city,region,postal_code,published,is_demo) select slug,name,category,city,region,nullif(postal_code,''),true,false from ca_seed on conflict(slug) do nothing;
insert into public.directory_locations(listing_id,address,city,region,postal_code) select l.id,s.address,s.city,s.region,nullif(s.postal_code,'') from ca_seed s join public.directory_listings l using(slug) where s.address<>'' and not exists(select 1 from public.directory_locations d where d.listing_id=l.id);
commit;
