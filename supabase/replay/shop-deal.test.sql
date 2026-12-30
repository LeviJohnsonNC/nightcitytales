-- Disposable test data only. Execute after the baseline + all migrations.
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-000000000001');
INSERT INTO public.characters (id,user_id,name,role,creation_method) VALUES
 ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','Shop test','tech','streetrat');
INSERT INTO public.campaigns(id,user_id,character_id,name,phase,location_key,day,minute) VALUES
 ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Shop test','life','d3',2,1430);
INSERT INTO public.campaign_vitals(campaign_id,hp_current,hp_max,seriously_wounded_threshold,humanity_current,humanity_max,eurobucks)
 VALUES ('00000000-0000-0000-0000-000000000003',40,40,20,40,40,425);

-- Fail each step separately. Check the whole basket after every rollback.
CREATE FUNCTION pg_temp.cut_connection() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF current_setting('test.cut',true)=TG_TABLE_NAME THEN RAISE EXCEPTION 'cut' USING ERRCODE='P0420'; END IF;
 RETURN NEW;
END $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['campaign_inventory','campaign_flags','campaign_vitals','campaigns',
   'campaign_clocks','campaign_factions','campaign_events'] LOOP
   EXECUTE format('CREATE TRIGGER shop_fault AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION pg_temp.cut_connection()',t);
 END LOOP;
END $$;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
DO $$
DECLARE
 cid uuid := '00000000-0000-0000-0000-000000000003';
 p jsonb := '{
   "campaign":"00000000-0000-0000-0000-000000000003","request":"00000000-0000-0000-0000-000000000004",
   "visit":"visit1","place":"d3","before":{"seq":0,"phase":"life","location_key":"d3","day":2,"minute":1430,"cash":425,"regulars":null},
   "after":{"day":3,"minute":10},"regulars":["gun_shop@d3"],
   "quote":{"vendorId":"gun_shop@d3","itemId":"basic_ammo","kind":"ammunition","slot":"ammunition",
     "minutes":20,"after":415,"cost":10,"quantity":1,"equip":false,"got":{"quantity":10}},
   "receipt":{"type":"purchase","summary":"Test ammo receipt","data":{"day":2,"vendorId":"gun_shop@d3",
      "kind":"ammunition","slot":"ammunition","itemId":"basic_ammo","quantity":1,"cost":10,"minutes":20,"visit":"visit1"}},
   "events":[]
 }';
 probe jsonb;
 t text;
BEGIN
 IF has_function_privilege('anon','public.apply_shop_deal(jsonb)','execute') OR
    NOT has_function_privilege('authenticated','public.apply_shop_deal(jsonb)','execute')
 THEN RAISE EXCEPTION 'bad shop grants'; END IF;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',true);
 BEGIN
   PERFORM public.apply_shop_deal(p);
   RAISE EXCEPTION 'wrong account was allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'campaign not found' THEN RAISE; END IF;
 END;
 PERFORM set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);

 probe := p || '{"clocks":[{"clockKey":"test","label":"Heat","before":null,"segments":6,"hidden":false,"filled":1,"data":{}}],
   "factions":[{"factionId":"arasaka","name":"Arasaka","before":null,"standing":-1}],
   "events":[{"type":"pressure_moved","summary":"test","data":{}}]}'::jsonb;
 FOREACH t IN ARRAY ARRAY['campaign_inventory','campaign_flags','campaign_vitals','campaigns',
   'campaign_clocks','campaign_factions','campaign_events'] LOOP
   PERFORM set_config('test.cut',t,true);
   BEGIN
     PERFORM public.apply_shop_deal(probe);
     RAISE EXCEPTION 'expected fault in %',t;
   EXCEPTION WHEN SQLSTATE 'P0420' THEN NULL;
   END;
   IF EXISTS(SELECT 1 FROM public.campaign_inventory WHERE campaign_id=cid)
    OR EXISTS(SELECT 1 FROM public.campaign_flags WHERE campaign_id=cid)
    OR EXISTS(SELECT 1 FROM public.campaign_events WHERE campaign_id=cid)
    OR EXISTS(SELECT 1 FROM public.campaign_clocks WHERE campaign_id=cid)
    OR EXISTS(SELECT 1 FROM public.campaign_factions WHERE campaign_id=cid)
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>425
    OR (SELECT day FROM public.campaigns WHERE id=cid)<>2
   THEN RAISE EXCEPTION 'partial deal after %',t; END IF;
 END LOOP;
 PERFORM set_config('test.cut','',true);
 IF public.apply_shop_deal(jsonb_set(p,'{before,seq}','1')) OR public.apply_shop_deal(jsonb_set(p,'{place}','"k3"'))
 THEN RAISE EXCEPTION 'stale shop'; END IF;
 IF NOT public.apply_shop_deal(p) THEN RAISE EXCEPTION 'first purchase rejected'; END IF;
 IF NOT public.apply_shop_deal(p) THEN RAISE EXCEPTION 'lost response rejected'; END IF;
 IF public.apply_shop_deal(jsonb_set(p,'{request}',to_jsonb(gen_random_uuid())))
 THEN RAISE EXCEPTION 'stale tab'; END IF;
 IF (SELECT sum(quantity) FROM public.campaign_inventory WHERE campaign_id=cid) IS DISTINCT FROM 10::bigint
    OR (SELECT count(*) FROM public.campaign_events WHERE campaign_id=cid)<>1
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>415
    OR (SELECT minute FROM public.campaigns WHERE id=cid)<>10
 THEN RAISE EXCEPTION 'lost response or stale tab'; END IF;
END $$;
-- Lose the reply on a conversion, then try the same panel with a new
-- transaction id, fresh balance, room revision and ledger position.
RESET ROLE;
INSERT INTO public.encounters(id,campaign_id,status,order_ids,origin,layout)
VALUES ('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000003','friendlies_won',
 '["00000000-0000-0000-0000-000000000006"]','{"version":1,"phase":"life"}',
 '{"version":1,"arena":{"key":"scene:fixture","label":"Intersection","extent":{"width":24,"height":24},"playerStart":{"x":9,"y":19},"hostileSlots":[],"cover":[]}}');
INSERT INTO public.encounter_combatants(id,encounter_id,is_player,name,side,ref,body,hp_max,hp_current,seriously_wounded_threshold,data)
VALUES ('00000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000005',true,'Player','friendly',6,6,40,40,20,
 '{"skirmish":{"salvage":[{"encounterId":"00000000-0000-0000-0000-000000000005","id":"last_stop_0","damage":4,"place":"Intersection","day":2}]}}');
UPDATE public.campaigns SET location_key='h3' WHERE id='00000000-0000-0000-0000-000000000003';
SET LOCAL ROLE authenticated;
DO $$
DECLARE
 cid uuid := '00000000-0000-0000-0000-000000000003';
 panel jsonb := '{"encounterId":"00000000-0000-0000-0000-000000000005","id":"last_stop_0","damage":4,"place":"Intersection","day":2}';
 receipt uuid := gen_random_uuid();
 p jsonb := '{
   "visit":"shed","place":"h3","before":{"phase":"life","location_key":"h3","day":3,"minute":10,"cash":415,"regulars":["gun_shop@d3"],"room":null},
   "after":{"day":3,"minute":30},"quote":{"vendorId":"home@h3","itemId":"last_stop_table","kind":"home","slot":"home",
     "minutes":20,"after":365,"cost":50,"quantity":1,"equip":false,"got":{"quantity":1}},
   "receipt":{"type":"purchase","summary":"Table receipt","data":{"day":3,"vendorId":"home@h3",
      "kind":"home","slot":"home","itemId":"last_stop_table","quantity":1,"cost":50,"minutes":20,"visit":"shed"}},
   "events":[]
 }';
 room jsonb;
BEGIN
 SELECT p||jsonb_build_object('campaign',cid,'request',receipt,'before',p->'before'||
   jsonb_build_object('housing_id',c.housing_id,'home_place_key',c.home_place_key,
      'seq',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid)))
 INTO p FROM public.campaigns c WHERE c.id=cid;
 room := jsonb_build_object('by',receipt,'rev',1,'bill',null,'room',jsonb_build_object('boxes',
   jsonb_build_array(jsonb_build_object('good','last_stop_table','mark',jsonb_build_object('panel',panel)))));
 p := jsonb_set(jsonb_set(p,'{receipt,data,panel}',panel),'{quote,panel}',panel)||jsonb_build_object('room',room);
 IF public.apply_shop_deal(p) THEN RAISE EXCEPTION 'uncollected panel'; END IF;
 INSERT INTO public.campaign_events(campaign_id,id,type,summary,data)
   VALUES(cid,(panel->>'encounterId')::uuid,'panel_recovered','Recovered a panel',jsonb_build_object('panels',jsonb_build_array(panel)));
 p := jsonb_set(p,'{before,seq}',to_jsonb((SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid)));
 IF public.apply_shop_deal(jsonb_set(p,'{room,room,boxes,0,mark,panel,damage}','20'))
 THEN RAISE EXCEPTION 'changed scars'; END IF;
 PERFORM set_config('test.cut','campaign_events',true);
 BEGIN
   PERFORM public.apply_shop_deal(p);
   RAISE EXCEPTION 'no injected failure';
 EXCEPTION WHEN SQLSTATE 'P0420' THEN NULL; END;
 PERFORM set_config('test.cut','',true);
 IF EXISTS(SELECT 1 FROM public.campaign_flags WHERE campaign_id=cid AND flag='home_room')
    OR (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>415
 THEN RAISE EXCEPTION 'charged or shipped before receipt'; END IF;
 IF NOT public.apply_shop_deal(p) THEN RAISE EXCEPTION 'table refused'; END IF;
 IF NOT public.apply_shop_deal(p) THEN RAISE EXCEPTION 'retry refused'; END IF;
 receipt := gen_random_uuid();
 p := p || jsonb_build_object('request',receipt,'visit','second',
    'before',p->'before'||jsonb_build_object('room',room,'minute',30,'cash',365,
      'seq',(SELECT max(seq) FROM public.campaign_events WHERE campaign_id=cid)),
    'after','{"day":3,"minute":50}'::jsonb,'room',room||jsonb_build_object('by',receipt,'rev',2));
 p := jsonb_set(jsonb_set(p,'{receipt,data,visit}','"second"'),'{quote,after}','315');
 IF public.apply_shop_deal(p) OR
   (SELECT eurobucks FROM public.campaign_vitals WHERE campaign_id=cid)<>365 OR
   (SELECT value FROM public.campaign_flags WHERE campaign_id=cid AND flag='home_room') IS DISTINCT FROM room
 THEN RAISE EXCEPTION 'panel converted twice'; END IF;
END $$;
ROLLBACK;
