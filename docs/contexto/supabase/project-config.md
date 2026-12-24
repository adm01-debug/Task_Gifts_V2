# Configuração do projeto (Management API, segredos redigidos)

| campo | valor |
|---|---|
| projeto | Task_Gifts_V2 |
| região | us-east-2 |
| URL | https://eidsaqymojyuhprobfpn.supabase.co |
| schemas expostos (PostgREST) | public,graphql_public |
| max_rows (PostgREST) | 1000 |
| extra_search_path | public, extensions |
| PITR |  |
| branches | 0 |

```json
{
  "backups_config": null,
  "branches": null,
  "custom_hostname": null,
  "network_restrictions": null,
  "pooler_config": null,
  "postgres_config": {},
  "postgrest_config": {
    "db_extra_search_path": "public, extensions",
    "db_pool": null,
    "db_pool_acquisition_timeout": 10,
    "db_pool_max_idletime": 30,
    "db_pool_max_lifetime": 1800,
    "db_schema": "public,graphql_public",
    "jwt_secret": "[REDACTED]",
    "max_rows": 1000
  },
  "project": {
    "created_at": "2026-07-24T18:01:19.135202Z",
    "id": "eidsaqymojyuhprobfpn",
    "name": "Task_Gifts_V2",
    "organization_id": "cbrlzjdoqdynorjnmmrg",
    "region": "us-east-2",
    "status": "ACTIVE_HEALTHY"
  },
  "ssl_enforcement": null,
  "url": "https://eidsaqymojyuhprobfpn.supabase.co"
}
```
