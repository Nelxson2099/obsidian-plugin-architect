# Obsidian Plugin Architect

**Descubre qué filtra tu plugin de Obsidian antes de publicarlo.**

Una skill para agentes de IA que ayuda a crear, traducir y publicar plugins de Obsidian. Incluye un comprobador que también puedes usar por separado: no instala nada, no usa internet y no modifica tus archivos.

[Read in English](README.md)

## Por qué

Obsidian guarda la configuración de cada usuario en `data.json`, junto al código del plugin. Mientras desarrollas, ese archivo contiene *tus* notas, tokens y datos de cuentas. Basta un `git add .` para hacerlo público, y si lo borras después, sigue en el historial.

## Instalación

Para Claude Code, Codex, Cursor y otros agentes que leen `SKILL.md`:

```bash
npx skills add Nelxson2099/obsidian-plugin-architect
```

También puedes copiar `skills/obsidian-plugin-architect` a la carpeta de skills de tu agente (`~/.claude/skills` en Claude Code). Después pídele:

> Revisa mi plugin antes de hacer público el repositorio.

> Agrega español a este plugin.

> Prepara la versión 1.2.0 para publicarla.

## Usar solo el comprobador

Necesitas Node.js 20 o posterior.

```bash
git clone https://github.com/Nelxson2099/obsidian-plugin-architect
node obsidian-plugin-architect/skills/obsidian-plugin-architect/scripts/preflight.mjs ruta/de/tu-plugin --deny "Tu Nombre,Tu Universidad"
```

Con `--deny` falla si alguna de esas palabras se va a publicar, y nunca las muestra. `--strict` también falla con avisos y `--json` da una salida para otros programas.

## Límites

Busca patrones, no entiende tu código. Puede pasar por alto una filtración o marcar algo inofensivo, y no revisa el contenido de commits antiguos. Un resultado limpio no garantiza que aprueben tu plugin. Úsalo junto al [`eslint-plugin-obsidianmd`](https://github.com/obsidianmd/eslint-plugin) oficial.

## Contribuir

¿Rechazaron tu plugin por algo que esto no detectó? [Abre un issue](https://github.com/Nelxson2099/obsidian-plugin-architect/issues) con el mensaje que recibiste.

## Licencia

[MIT](LICENSE). Proyecto no afiliado a Obsidian.
