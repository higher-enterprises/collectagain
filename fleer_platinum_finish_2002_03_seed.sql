-- Apply migration 039 before running this checklist seed.
begin;
select pg_advisory_xact_lock(821002);
create temporary table fleer_checked(card_number integer primary key,player text not null,team text not null) on commit drop;
insert into fleer_checked values
  (1, 'Vince Carter', 'Toronto Raptors'),
  (2, 'Lamar Odom', 'Los Angeles Clippers'),
  (3, 'Darrell Armstrong', 'Orlando Magic'),
  (4, 'Kwame Brown', 'Washington Wizards'),
  (5, 'Ron Artest', 'Indiana Pacers'),
  (6, 'Kurt Thomas', 'New York Knicks'),
  (7, 'Jerry Stackhouse', 'Washington Wizards'),
  (8, 'Eddie Griffin', 'Houston Rockets'),
  (9, 'David Wesley', 'New Orleans Hornets'),
  (10, 'Morris Peterson', 'Toronto Raptors'),
  (11, 'Jon Barry', 'Detroit Pistons'),
  (12, 'Troy Hudson', 'Minnesota Timberwolves'),
  (13, 'Kenny Anderson', 'New Orleans Hornets'),
  (14, 'Corliss Williamson', 'Detroit Pistons'),
  (15, 'Kevin Garnett', 'Minnesota Timberwolves'),
  (16, 'Desmond Mason', 'Milwaukee Bucks'),
  (17, 'Lucious Harris', 'New Jersey Nets'),
  (18, 'Steve Smith', 'San Antonio Spurs'),
  (19, 'Nick Van Exel', 'Dallas Mavericks'),
  (20, 'Tyson Chandler', 'Chicago Bulls'),
  (21, 'Shane Battier', 'Memphis Grizzlies'),
  (22, 'Rasheed Wallace', 'Portland Trail Blazers'),
  (23, 'Donyell Marshall', 'Chicago Bulls'),
  (24, 'Anfernee Hardaway', 'Phoenix Suns'),
  (25, 'Antoine Walker', 'Boston Celtics'),
  (26, 'Kobe Bryant', 'Los Angeles Lakers'),
  (27, 'Keith Van Horn', 'Philadelphia 76ers'),
  (28, 'Elton Brand', 'Los Angeles Clippers'),
  (29, 'Grant Hill', 'Orlando Magic'),
  (30, 'Elden Campbell', 'Seattle SuperSonics'),
  (31, 'John Stockton', 'Utah Jazz'),
  (32, 'Wally Szczerbiak', 'Minnesota Timberwolves'),
  (33, 'Speedy Claxton', 'San Antonio Spurs'),
  (34, 'Voshon Lenard', 'Toronto Raptors'),
  (35, 'Eddie Jones', 'Miami Heat'),
  (36, 'Bonzi Wells', 'Portland Trail Blazers'),
  (37, 'Jalen Rose', 'Chicago Bulls'),
  (38, 'Jason Williams', 'Memphis Grizzlies'),
  (39, 'Tom Gugliotta', 'Phoenix Suns'),
  (40, 'Juwan Howard', 'Denver Nuggets'),
  (41, 'Michael Redd', 'Milwaukee Bucks'),
  (42, 'David Robinson', 'San Antonio Spurs'),
  (43, 'Steve Nash', 'Dallas Mavericks'),
  (44, 'Vlade Divac', 'Sacramento Kings'),
  (45, 'Avery Johnson', 'Dallas Mavericks'),
  (46, 'Scottie Pippen', 'Portland Trail Blazers'),
  (47, 'Eric Williams', 'Boston Celtics'),
  (48, 'Derek Fisher', 'Los Angeles Lakers'),
  (49, 'Tony Battie', 'Boston Celtics'),
  (50, 'Rick Fox', 'Los Angeles Lakers'),
  (51, 'Theo Ratliff', 'Atlanta Hawks'),
  (52, 'Corey Maggette', 'Los Angeles Clippers'),
  (53, 'Jermaine O''Neal', 'Indiana Pacers'),
  (54, 'Bryon Russell', 'Washington Wizards'),
  (55, 'Steve Francis', 'Houston Rockets'),
  (56, 'Jamal Mashburn', 'New Orleans Hornets'),
  (57, 'Jerome Williams', 'Toronto Raptors'),
  (58, 'Gilbert Arenas', 'Golden State Warriors'),
  (59, 'Joe Smith', 'Minnesota Timberwolves'),
  (60, 'Brent Barry', 'Seattle SuperSonics'),
  (61, 'Marcus Camby', 'Denver Nuggets'),
  (62, 'Toni Kukoc', 'Milwaukee Bucks'),
  (63, 'Tim Duncan', 'San Antonio Spurs'),
  (64, 'Ira Newble', 'Atlanta Hawks'),
  (65, 'Brian Grant', 'Miami Heat'),
  (66, 'Jason Terry', 'Atlanta Hawks'),
  (67, 'Andre Miller', 'Los Angeles Clippers'),
  (68, 'Mike Miller', 'Memphis Grizzlies'),
  (69, 'Troy Murphy', 'Golden State Warriors'),
  (70, 'P.J. Brown', 'New Orleans Hornets'),
  (71, 'Jason Richardson', 'Golden State Warriors'),
  (72, 'Glenn Robinson', 'Atlanta Hawks'),
  (73, 'Richard Jefferson', 'New Jersey Nets'),
  (74, 'Richard Hamilton', 'Detroit Pistons'),
  (75, 'Jason Kidd', 'New Jersey Nets'),
  (76, 'Rashard Lewis', 'Seattle SuperSonics'),
  (77, 'Kenny Satterfield', 'Philadelphia 76ers'),
  (78, 'Terrell Brandon', 'Minnesota Timberwolves'),
  (79, 'Dirk Nowitzki', 'Dallas Mavericks'),
  (80, 'Chris Webber', 'Sacramento Kings'),
  (81, 'Michael Finley', 'Dallas Mavericks'),
  (82, 'Malik Allen', 'Miami Heat'),
  (83, 'Bobby Jackson', 'Sacramento Kings'),
  (84, 'Darius Miles', 'Cleveland Cavaliers'),
  (85, 'Kendall Gill', 'Minnesota Timberwolves'),
  (86, 'Damon Stoudamire', 'Portland Trail Blazers'),
  (87, 'Shammond Williams', 'Denver Nuggets'),
  (88, 'Stephon Marbury', 'Phoenix Suns'),
  (89, 'Shareef Abdur-Rahim', 'Atlanta Hawks'),
  (90, 'Charlie Ward', 'New York Knicks'),
  (91, 'Michael Jordan', 'Washington Wizards'),
  (92, 'Jamaal Magloire', 'New Orleans Hornets'),
  (93, 'Karl Malone', 'Utah Jazz'),
  (94, 'Kerry Kittles', 'New Jersey Nets'),
  (95, 'Lindsey Hunter', 'Toronto Raptors'),
  (96, 'Gary Payton', 'Milwaukee Bucks'),
  (97, 'Travis Best', 'Miami Heat'),
  (98, 'Derek Anderson', 'Portland Trail Blazers'),
  (99, 'Stromile Swift', 'Memphis Grizzlies'),
  (100, 'Shaquille O''Neal', 'Los Angeles Lakers'),
  (101, 'Derrick Coleman', 'Philadelphia 76ers'),
  (102, 'DeShawn Stevenson', 'Utah Jazz'),
  (103, 'Jamaal Tinsley', 'Indiana Pacers'),
  (104, 'Latrell Sprewell', 'New York Knicks'),
  (105, 'Larry Hughes', 'Washington Wizards'),
  (106, 'Eddy Curry', 'Chicago Bulls'),
  (107, 'Shawn Marion', 'Phoenix Suns'),
  (108, 'Paul Pierce', 'Boston Celtics'),
  (109, 'Samaki Walker', 'Los Angeles Lakers'),
  (110, 'Allen Iverson', 'Philadelphia 76ers'),
  (111, 'Michael Olowokandi', 'Los Angeles Clippers'),
  (112, 'Tracy McGrady', 'Orlando Magic'),
  (113, 'Shawn Bradley', 'Dallas Mavericks'),
  (114, 'Reggie Miller', 'Indiana Pacers'),
  (115, 'Antonio McDyess', 'New York Knicks'),
  (116, 'Calbert Cheaney', 'Utah Jazz'),
  (117, 'Al Harrington', 'Indiana Pacers'),
  (118, 'Allan Houston', 'New York Knicks'),
  (119, 'Andrei Kirilenko', 'Utah Jazz'),
  (120, 'Courtney Alexander', 'New Orleans Hornets'),
  (121, 'Alvin Williams', 'Toronto Raptors'),
  (122, 'Antawn Jamison', 'Golden State Warriors'),
  (123, 'Dikembe Mutombo', 'New Jersey Nets'),
  (124, 'Tony Parker', 'San Antonio Spurs'),
  (125, 'Raef LaFrentz', 'Dallas Mavericks'),
  (126, 'Ray Allen', 'Seattle SuperSonics'),
  (127, 'Peja Stojakovic', 'Sacramento Kings'),
  (128, 'Zydrunas Ilgauskas', 'Cleveland Cavaliers'),
  (129, 'Gerald Wallace', 'Sacramento Kings'),
  (130, 'Ruben Patterson', 'Portland Trail Blazers'),
  (131, 'Pau Gasol', 'Memphis Grizzlies'),
  (132, 'Joe Johnson', 'Phoenix Suns'),
  (133, 'Aaron McKie', 'Philadelphia 76ers'),
  (134, 'Walter McCarty', 'Boston Celtics'),
  (135, 'Baron Davis', 'New Orleans Hornets'),
  (136, 'Kenyon Martin', 'New Jersey Nets'),
  (137, 'Antonio Davis', 'Toronto Raptors'),
  (138, 'Ben Wallace', 'Detroit Pistons'),
  (139, 'Sam Cassell', 'Milwaukee Bucks'),
  (140, 'Mike Bibby', 'Sacramento Kings'),
  (141, 'Cuttino Mobley', 'Houston Rockets'),
  (142, 'LaPhonso Ellis', 'Miami Heat'),
  (143, 'Shandon Anderson', 'New York Knicks'),
  (144, 'Hedo Turkoglu', 'Sacramento Kings'),
  (145, 'Matt Harpring', 'Utah Jazz'),
  (146, 'Dion Glover', 'Atlanta Hawks'),
  (147, 'Tony Delk', 'Boston Celtics'),
  (148, 'Ricky Davis', 'Cleveland Cavaliers'),
  (149, 'James Posey', 'Houston Rockets'),
  (150, 'Chucky Atkins', 'Detroit Pistons'),
  (151, 'Danny Fortson', 'Golden State Warriors'),
  (152, 'Robert Horry', 'Los Angeles Lakers'),
  (153, 'Rasho Nesterovic', 'Minnesota Timberwolves'),
  (154, 'Pat Garrity', 'Orlando Magic'),
  (155, 'Todd MacCulloch', 'Philadelphia 76ers'),
  (156, 'Eric Snow', 'Philadelphia 76ers'),
  (157, 'Malik Rose', 'San Antonio Spurs'),
  (158, 'Vladimir Radmanovic', 'Seattle SuperSonics'),
  (159, 'Trenton Hassell', 'Chicago Bulls'),
  (160, 'Brad Miller', 'Indiana Pacers'),
  (161, 'Kareem Rush', 'Los Angeles Lakers'),
  (162, 'Nikoloz Tskitishvili', 'Denver Nuggets'),
  (163, 'Nene Hilario', 'Denver Nuggets'),
  (164, 'Marcus Haislip', 'Milwaukee Bucks'),
  (165, 'Jiri Welsch', 'Golden State Warriors'),
  (166, 'Dan Dickau', 'Atlanta Hawks'),
  (167, 'Vincent Yarbrough', 'Denver Nuggets'),
  (168, 'Tito Maddox', 'Houston Rockets'),
  (169, 'Mike Dunleavy', 'Golden State Warriors'),
  (170, 'Chris Wilcox', 'Los Angeles Clippers'),
  (171, 'Jared Jeffries', 'Washington Wizards'),
  (172, 'Bostjan Nachbar', 'Houston Rockets'),
  (173, 'Frank Williams', 'New York Knicks'),
  (174, 'Reggie Evans', 'Seattle SuperSonics'),
  (175, 'Casey Jacobsen', 'Phoenix Suns'),
  (176, 'Tayshaun Prince', 'Detroit Pistons'),
  (177, 'Mike Batiste', 'Memphis Grizzlies'),
  (178, 'Drew Gooden', 'Orlando Magic'),
  (179, 'Dajuan Wagner', 'Cleveland Cavaliers'),
  (180, 'Tamar Slay', 'New Jersey Nets'),
  (181, 'Melvin Ely', 'Los Angeles Clippers'),
  (182, 'Rasual Butler', 'Miami Heat'),
  (183, 'Dan Gadzuric', 'Milwaukee Bucks'),
  (184, 'Ryan Humphrey', 'Memphis Grizzlies'),
  (185, 'Gordan Giricek', 'Orlando Magic'),
  (186, 'Mehmet Okur', 'Detroit Pistons'),
  (187, 'Jay Williams', 'Chicago Bulls'),
  (188, 'Caron Butler', 'Miami Heat'),
  (189, 'Qyntel Woods', 'Portland Trail Blazers'),
  (190, 'Amare Stoudemire', 'Phoenix Suns'),
  (191, 'Yao Ming', 'Houston Rockets'),
  (192, 'Carlos Boozer', 'Cleveland Cavaliers'),
  (193, 'John Salmons', 'Philadelphia 76ers'),
  (194, 'Fred Jones', 'Indiana Pacers'),
  (195, 'Juan Dixon', 'Washington Wizards'),
  (196, 'Manu Ginobili', 'San Antonio Spurs'),
  (197, 'Pat Burke', 'Orlando Magic'),
  (198, 'Smush Parker', 'Cleveland Cavaliers'),
  (199, 'Lonny Baxter', 'Chicago Bulls'),
  (200, 'Ronald Murray', 'Seattle SuperSonics');

do $seed$
declare
 set_name constant text := '2002–03 Fleer Platinum Basketball — Platinum Finish /100';
 source constant text := 'https://mycardbatch.com/checklists/fleer-platinum-2002-basketball';
 category_key text;
 checklist uuid;
 card record;
 title text;
 resource uuid;
 resource_kind ca.resources.kind%type;
 catalog uuid;
 slot uuid;
 url_slug text;
begin
 if (select count(*) from fleer_checked)<>200 or
    exists(select 1 from generate_series(1,200) s(n) where not exists(select 1 from fleer_checked f where f.card_number=s.n)) then
   raise exception 'Expected the verified 200-card checklist';
 end if;
 select slug into strict category_key from ca.categories where lower(name)='sports cards';
 select r.kind into resource_kind
 from ca.catalog c join ca.resources r on r.id=c.resource_id
 where r.kind is not null
 order by (c.category_slug=category_key) desc,r.published desc,c.id
 limit 1;
 -- The deployed kind column is text and accepts a new classification.
 resource_kind:=coalesce(resource_kind,'catalog');
 select id into checklist from public.catalog_checklists where catalog_checklists.title=set_name;
 if checklist is null then
   insert into public.catalog_checklists(title,category,issue_year,manufacturer,brand,source_url)
   values(set_name,'Sports Cards',2003,'Fleer/SkyBox International','Fleer Platinum',source) returning id into checklist;
 end if;
 for card in select * from fleer_checked order by card_number loop
   title := format('2002-03 Fleer Platinum Finish #%s %s',card.card_number,card.player);
   select r.id,c.id into resource,catalog from ca.resources r
   join ca.catalog c on c.resource_id=r.id where r.name=title and c.category_slug=category_key;
   if catalog is null then
     url_slug:=format('2002-03-fleer-platinum-finish-%s',card.card_number);
     select r.id into resource from ca.resources r
     where r.kind=resource_kind and r.slug=url_slug and r.name=title;
     if resource is null then
       insert into ca.resources(name,slug,kind,published)
       values(title,url_slug,resource_kind,true) returning id into resource;
     end if;
     insert into ca.catalog(resource_id,category_slug,issue_year,year_precision)
     values(resource,category_key,2003,'exact') returning id into catalog;
   end if;
   insert into public.catalog_reference_details(catalog_id,manufacturer,brand,series,item_number,edition)
   values(catalog,'Fleer/SkyBox International','Fleer Platinum','2002-03 Fleer Platinum Basketball',card.card_number::text,'Platinum Finish /100')
   on conflict(catalog_id) do nothing;
   insert into public.catalog_checklist_slots(checklist_id,position,label)
   values(checklist,card.card_number,format('#%s %s · %s',card.card_number,card.player,card.team))
   on conflict(checklist_id,position) do update set label=excluded.label returning id into slot;
   if exists(select 1 from public.catalog_checklist_matches where slot_id=slot and catalog_id<>catalog)
   then raise exception 'Checklist slot % already points to a different catalog card',card.card_number; end if;
   insert into public.catalog_checklist_matches(checklist_id,slot_id,catalog_id) values(checklist,slot,catalog)
   on conflict(slot_id,catalog_id) do nothing;
 end loop;
 if (select count(*) from public.catalog_checklist_matches m
     join ca.catalog c on c.id=m.catalog_id join ca.resources r on r.id=c.resource_id and r.published
     where m.checklist_id=checklist)<>200 then
   raise exception 'Set needs 200 published catalog matches';
 end if;
 update public.catalog_checklists set published=true where id=checklist;
end
$seed$;

select k.title,count(s.id) as checklist_cards
from public.catalog_checklists k join public.catalog_checklist_slots s on s.checklist_id=k.id
where k.title='2002–03 Fleer Platinum Basketball — Platinum Finish /100' group by k.title;
commit;
