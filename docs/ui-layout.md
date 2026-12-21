# Responsive layout architecture

## Three top-level regions

Database Studio uses a device-specific composition with three top-level regions. The regions are layout boundaries, not separate feature implementations.

### Mobile

1. **Toolbar** — application identity and overflow menu. Database navigation and management commands are in the drawer, so the page does not require horizontal scrolling to reach them.
2. **Editor Area** — current database identity and SQL editing controls.
3. **Action Area** — query results, schema/table navigation, and selected table data.

The mobile document order follows the user's primary workflow: identify the database, edit SQL, then inspect results. The toolbar remains reachable while scrolling. The drawer owns database navigation and database-level commands.

### Desktop

1. **Navigation Bar** — application identity and global commands.
2. **Sidebar** — database navigation and, in future iterations, schema/history navigation.
3. **Main Panel** — editor and action/result panes.

The desktop main panel can allocate space to editor and results independently. Sidebar and panel boundaries are explicit so resizers, collapse controls, and persisted layout preferences can be added without coupling them to SQL execution state.

### Tablet

Tablet uses a single sidebar/main-panel split where space permits. The action area can use a two-column arrangement, with results taking the full row. At compact widths it follows the mobile composition.

## Implementation rules

- Keep database/SQL state and event handlers independent of responsive layout.
- Move existing DOM nodes between the desktop sidebar and mobile drawer; do not duplicate database controls or create competing state.
- Keep the default layout simple. Add pane resizing only when there is enough width and a real use case.
- Do not make keyboard shortcuts the only way to access an action.
- Preserve SQL text, selected database, query results, and history when crossing breakpoints.
- Use semantic region labels and ensure drawer focus/keyboard behavior remains native through `dialog`.

## Reference products

- Beekeeper Studio: focused SQL workspace and restrained visual density.
- Visual Studio Code: nested workbench regions, independently collapsible sidebars/panels, and editor-centric desktop layout.
- Supabase Studio: responsive web navigation and database-oriented workflows.

These are design references, not pixel-copy targets. Material 3 tokens and the product's Simple-is-best principle remain the visual baseline.
