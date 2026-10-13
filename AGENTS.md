<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Child profile data access lives only in `src/lib/child.ts` (typed queries, age helpers, draft mapping) — so later features reuse one source.
- Signed-in pages live under `src/routes/_authenticated/_app/` (shell + child-required gate); onboarding sits outside `_app` — so the shell never renders without a child.
- Design tokens (palette, fonts, chip/field/card utilities) live in `src/styles.css`; components use semantic classes only — so light/dark stay consistent.
