<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Marketplace rules (banned terms, 8-listing limit, -10% price, fuzzy search, Top 24h ordering) live as pure functions in `src/lib/regras.ts` with tests in `src/test/regras.test.ts`; UI calls them, never re-implements them. Why: one tested source for business rules.
- App data (listings, saved items, offers, messages, plan) lives in Lovable Cloud tables, reached only through server functions in `src/lib/loja.functions.ts`; `LojaProvider` in `src/lib/store.tsx` wraps them with TanStack Query. Checkout is still a simulation. Why: one server-checked path for every read and write.
- Listing and avatar photos sit in private storage buckets and are stored as `storage:<bucket>/<path>`; the server turns them into signed URLs. Why: the workspace blocks public buckets.
- Portugal's distrito → concelho → freguesia list is the static `public/localidades.json`, fetched in the browser by the publish form. Why: too large to bundle into server code.
