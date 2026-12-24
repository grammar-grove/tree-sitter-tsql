# tree-sitter-tsql

[![CI](https://github.com/grammar-grove/tree-sitter-tsql/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-tsql/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for T-SQL, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [Crary-Systems/tree-sitter-tsql](https://github.com/Crary-Systems/tree-sitter-tsql) with its history.
Upstream changes are merged in by hand; the [polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced
commit.

## Coverage

The grammar covers a subset of T-SQL: `SELECT` (joins, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, subqueries),
`INSERT`, `UPDATE`, `DROP`, `ALTER TABLE`, `EXECUTE`, `USE`, `SET ... ON|OFF`, `GO`, `CREATE TABLE`, and
`CREATE`/`ALTER` of views, procedures and functions. Other statements and clauses (such as `DELETE`, `TOP`,
`DISTINCT`, `UNION`, `CASE` and table hints) give parse errors.

A view, procedure or function body is one `body` node that runs to the next `GO` or the end of the file, as the batch
does in SQL Server. The statements inside it are not parsed. Block comments nest.

A `[...]` or `"..."` name is an `id_` with a `delimited_name` child holding the text between the delimiters.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Develop

Install [mise](https://mise.jdx.dev) and a C compiler, then:

```sh
mise install
mise run test     # generate the parser and run the tests
mise run verify   # the extra checks CI runs
mise run lint
mise run format
```

Change `grammar.js` and add a case under `test/corpus/` for every fix. Never rewrite published history: downstream
pins commits by SHA.

## License

Changes made here are [MIT](LICENSE), which also retains the copyright of the
[ANTLR T-SQL grammar](https://github.com/antlr/grammars-v4/tree/master/sql/tsql) authors, from whose MIT-licensed rules
this grammar is adapted. The upstream grammar by Crary Systems is [BSD-2-Clause](LICENSE-BSD-2-Clause).
