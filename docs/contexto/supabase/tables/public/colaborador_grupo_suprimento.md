# public.colaborador_grupo_suprimento

> Colaborador que nao quer receber o aviso no grupo do departamento (Zapp).

| propriedade | valor |
|---|---|
| tipo | table |
| owner | postgres |
| RLS habilitado | sim |
| RLS forçado (owner) | não |
| policies | 4 |
| realtime (publication) | não |
| replica identity | default |
| vem de extensão | não |


## Colunas

| # | coluna | tipo | nullable | default | identity/generated | comentário |
|---|---|---|---|---|---|---|
| 1 | `usuario_id` | `uuid` | não |  |  |  |
| 2 | `motivo` | `text` | sim |  |  |  |
| 3 | `suprimido_por` | `uuid` | sim |  |  |  |
| 4 | `created_at` | `timestamp with time zone` | não | `now()` |  |  |


## Constraints

| nome | tipo | definição | on delete | on update | validada |
|---|---|---|---|---|---|
| colaborador_grupo_suprimento_motivo_tamanho | CHECK | `CHECK (motivo IS NULL OR length(btrim(motivo)) >= 2 AND length(btrim(motivo)) <= 200)` |  |  | sim |
| colaborador_grupo_suprimento_pkey | PRIMARY KEY | `PRIMARY KEY (usuario_id)` |  |  | sim |
| colaborador_grupo_suprimento_suprimido_por_fkey | FOREIGN KEY | `FOREIGN KEY (suprimido_por) REFERENCES profiles(id) ON DELETE SET NULL` | SET NULL | NO ACTION | sim |
| colaborador_grupo_suprimento_usuario_id_fkey | FOREIGN KEY | `FOREIGN KEY (usuario_id) REFERENCES profiles(id) ON DELETE CASCADE` | CASCADE | NO ACTION | sim |


## Índices

| nome | método | colunas | único | válido | predicado | definição |
|---|---|---|---|---|---|---|
| colaborador_grupo_suprimento_pkey | btree | usuario_id | sim | sim |  | `CREATE UNIQUE INDEX colaborador_grupo_suprimento_pkey ON public.colaborador_grupo_suprimento USING btree (usuario_id)` |


## Policies (RLS)

### `colaborador_grupo_suprimento_dono`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `(usuario_id = auth.uid())` |
| WITH CHECK |  |

### `colaborador_grupo_suprimento_dono_apaga`

| campo | valor |
|---|---|
| comando | DELETE |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `((usuario_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))` |
| WITH CHECK |  |

### `colaborador_grupo_suprimento_dono_insere`

| campo | valor |
|---|---|
| comando | INSERT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING |  |
| WITH CHECK | `((usuario_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))` |

### `colaborador_grupo_suprimento_leitura_gestor`

| campo | valor |
|---|---|
| comando | SELECT |
| tipo | PERMISSIVE |
| roles | authenticated |
| USING | `has_role(auth.uid(), 'admin'::app_role)` |
| WITH CHECK |  |


## Triggers

| nome | timing | eventos | nível | status | função |
|---|---|---|---|---|---|
| zz_exclusao_logica | BEFORE | DELETE | ROW | enabled | public.arquivar_registro_excluido |
| zz_exclusao_logica_inicio | BEFORE | DELETE | STATEMENT | enabled | public.barrar_exclusao_em_massa |
| zz_exclusao_logica_sem_esvaziar | BEFORE | TRUNCATE | STATEMENT | enabled | public.barrar_truncate |
| zz_exclusao_logica_uma_por_vez | BEFORE | DELETE | ROW | enabled | public.barrar_exclusao_em_massa |


## Grants

| role | privilégios |
|---|---|
| authenticated | DELETE, INSERT, SELECT |
| service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
