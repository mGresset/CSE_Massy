-- L’assistant du manuel remplace PROJECT_URL par l’URL du projet.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('cse-studio-courriels','* * * * *',$job$
  select net.http_post(
    url:='PROJECT_URL/functions/v1/cse-accounts',
    headers:=jsonb_build_object('Content-Type','application/json','x-cse-worker','1','Authorization','Bearer '||w.token::text),
    body:='{"action":"dispatch"}'::jsonb,timeout_milliseconds:=45000)
  from private.cse_mail_worker w
  where exists(select from private.cse_account_mail where available_at<=now())
$job$);
commit;

