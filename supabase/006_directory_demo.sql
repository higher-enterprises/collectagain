insert into public.directory_listings(slug,name,category,city,region,description,image_url,specialties,services,latitude,longitude,featured,is_demo,published) values
('demo-collectors-corner','The Collector''s Corner','Card Shops','Lincoln','CA','An illustrative hobby shop for collectors to buy, sell and trade.','/images/directory/store.webp',array['Sports Cards','Trading Cards','Memorabilia'],array['Buying','Selling','Trading','Consignment'],38.8916,-121.293, true,true,true),
('demo-dealer','Collectible Dealer','Dealers','Rocklin','CA','Sample collectible dealer profile.','/images/directory/dealer.webp',array['Sports Cards','Memorabilia'],array['Buying','Selling'],38.79,-121.24,true,true,true),
('demo-comics','Comic & Hobby Store','Comic Book Stores','Roseville','CA','Sample comic and hobby shop.','/images/directory/comics.webp',array['Comics','Toys & Figures'],array['Selling'],38.75,-121.29,true,true,true),
('demo-show','Collectible Show','Card Shows','Lincoln','CA','Illustrative collectible event listing; no scheduled event.','/images/directory/event.webp',array['Sports Cards','Trading Cards'],array['Exhibitions'],38.89,-121.29,true,true,true)
on conflict(slug) do nothing;
