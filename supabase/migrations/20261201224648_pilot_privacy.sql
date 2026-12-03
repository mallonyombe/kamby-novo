-- Pilot only: no optional telemetry or marketing. Historic records/contracts remain archived.
insert into kg_private.account_terms (version,title,sections)
values ('2026-12-02.1','Termos de utilização do Kamby', $terms$[
 {"title":"1. Sobre o Kamby","body":"O Kamby está em fase piloto. Permite consultar anúncios de lojas e contactar vendedores independentes. Podes navegar pelo catálogo e preparar o carrinho sem criar conta. Algumas funções poderão estar temporariamente indisponíveis enquanto testamos o serviço."},
 {"title":"2. Conta e utilização","body":"Para criar conta, tens de ter pelo menos 18 anos. Mantém os teus dados actualizados e protege o acesso à conta. Utiliza a plataforma de forma lícita e respeita os direitos de outras pessoas."},
 {"title":"3. Pedidos e compras","body":"O Kamby facilita o contacto; não vende os artigos das lojas nem recebe, guarda ou processa o dinheiro dos clientes. Enviar um pedido pelo WhatsApp não confirma uma compra. Confirma directamente com a loja a identidade do vendedor, os artigos, o stock, o preço total, o pagamento, a entrega e as condições de devolução. O contrato de compra é celebrado com o vendedor. Nunca envies dados de pagamento ao Kamby."},
 {"title":"4. Cancelamentos, devoluções e reclamações","body":"Contacta a loja para tratar da compra, troca, devolução ou reembolso. Conserva os comprovativos. Podes denunciar anúncios e contactar o Kamby sobre o funcionamento da plataforma. Estes termos não limitam direitos imperativos do consumidor nem excluem responsabilidades que a lei atribui ao próprio Kamby."},
 {"title":"5. Anúncios e denúncias","body":"As lojas devem apresentar informação exacta, preços e promoções verdadeiros, e ter autorização para usar o conteúdo publicado. O Kamby pode restringir anúncios ilícitos, enganosos ou que violem estes termos e tratar denúncias."},
 {"title":"6. Privacidade e contacto","body":"A Política de privacidade explica os dados usados no piloto. Quando os Termos forem actualizados poderás consultar a nova versão. Para questões da plataforma: kambyoficial@gmail.com."}
]$terms$::jsonb);
insert into kg_private.privacy_policy_versions (version) values ('2026-12-02.1');
revoke insert (id,store_id,kind,product_id) on public.kg_store_events from public,anon,authenticated;
revoke insert on public.kg_store_events from public,anon,authenticated;
revoke execute on function public.kg_record_app_session(uuid,uuid) from public,anon,authenticated;
revoke execute on function public.kg_record_contact_activity(uuid,uuid,uuid) from public,anon,authenticated;
revoke execute on function kg_private.record_contact_activity(uuid,uuid,uuid) from public,anon,authenticated;
revoke execute on function public.kg_email_marketing_choice(uuid,boolean) from public,anon,authenticated;
create or replace function kg_private.valid_registration(p_metadata jsonb) returns boolean
language sql stable set search_path = '' as $$
 select coalesce(p_metadata->'kamby_registration'='true'::jsonb
 and p_metadata->'adult_declared'='true'::jsonb and p_metadata->'legal_accepted'='true'::jsonb
 and p_metadata->'email_marketing'='false'::jsonb
 and p_metadata->>'terms_version'=versions->>'terms_version'
 and p_metadata->>'privacy_version'=versions->>'privacy_version',false)
 from (select public.kg_registration_documents() as versions) current_documents;
$$;
notify pgrst,'reload schema';
