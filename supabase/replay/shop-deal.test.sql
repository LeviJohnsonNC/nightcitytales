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
ROLLBACK;
